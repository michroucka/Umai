import type { ComponentProps } from "react";
import { readFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { Document, Font, G, Image, Page, Path, StyleSheet, Svg, Text, View, renderToBuffer } from "@react-pdf/renderer";
import type { Ingredient, RecipeWithDetails, Step } from "@/lib/types";
import { splitIntoTwoColumns, usesWideIngredientList } from "@/lib/print/print-layout";
import { scaledQuantity } from "@/lib/recipes/ingredient-quantity";
import { formatPortions, scaledPlainText } from "@/lib/recipes/recipe-share-text";
import { describeSourceLink, shortSourceUrl } from "@/lib/recipes/source-link";
import { formatPragueDate } from "@/lib/recipes/last-cooked";
import { formatPrepTime } from "@/lib/utils";
import { resolveUploadPath } from "@/lib/uploads/uploads";
import { sourceQrPath } from "@/lib/print/source-qr";
import { printTitle } from "@/lib/print/print-title";

const FONTS_DIR = path.join(process.cwd(), "assets", "fonts");
const LOGO_PATH = path.join(process.cwd(), "public", "brand", "umai-horizontal-on-light.svg");

Font.register({
    family: "DM Sans",
    fonts: [
        { src: path.join(FONTS_DIR, "DMSans-Regular.ttf"), fontWeight: 400 },
        { src: path.join(FONTS_DIR, "DMSans-SemiBold.ttf"), fontWeight: 600 },
        { src: path.join(FONTS_DIR, "DMSans-Bold.ttf"), fontWeight: 700 },
    ],
});
Font.register({ family: "Corben", src: path.join(FONTS_DIR, "Corben-Bold.ttf"), fontWeight: 700 });
// The built-in hyphenation is English and splits Czech words in odd places.
Font.registerHyphenationCallback((word) => [word]);

const mm = (millimetres: number) => millimetres * 2.835;

const INK = "#1e211f";
const MUTED = "#6b6f6a";
const NORI = "#2f4a3a";
const LINE = "#e6e2d8";

const styles = StyleSheet.create({
    page: {
        paddingVertical: mm(12),
        paddingHorizontal: mm(14),
        fontFamily: "DM Sans",
        fontSize: 10.5,
        color: INK,
    },
    header: { flexDirection: "row", alignItems: "flex-start" },
    titleColumn: { flex: 1 },
    title: { fontFamily: "Corben", fontWeight: 700, fontSize: 24, lineHeight: 1.3, letterSpacing: -0.48 },
    meta: { marginTop: mm(3.5), fontWeight: 600, color: NORI },
    tags: { marginTop: mm(1.5), fontSize: 9, color: MUTED },
    photo: { width: mm(38), height: mm(38), marginLeft: mm(8), borderRadius: mm(3), objectFit: "cover" },
    accent: { marginTop: mm(6), width: mm(18), height: mm(0.6), borderRadius: mm(0.3), backgroundColor: "#e8b931" },
    body: { marginTop: mm(6) },
    besideEachOther: { flexDirection: "row" },
    ingredients: { width: mm(62), marginRight: mm(9) },
    column: { flex: 1 },
    ingredientColumns: { flexDirection: "row" },
    firstIngredientColumn: { flex: 1, marginRight: mm(9) },
    stepsBelow: { marginTop: mm(6) },
    sectionTitle: { fontWeight: 700, fontSize: 13, marginBottom: mm(2.5) },
    ingredient: {
        flexDirection: "row",
        paddingVertical: mm(1.2),
        borderBottomWidth: 0.6,
        borderBottomColor: LINE,
        fontSize: 9.5,
        lineHeight: 1.35,
    },
    lastIngredient: { borderBottomWidth: 0 },
    tickCircle: {
        width: mm(3.6),
        height: mm(3.6),
        marginTop: 1,
        marginRight: mm(2.5),
        borderRadius: mm(1.8),
        borderWidth: 1,
        borderColor: "#9a9d97",
    },
    ingredientText: { flex: 1 },
    bold: { fontWeight: 700 },
    note: { fontSize: 8, color: MUTED },
    step: { flexDirection: "row", marginBottom: mm(3.5) },
    stepNumber: {
        width: mm(7),
        marginTop: -4,
        fontFamily: "Corben",
        fontWeight: 700,
        fontSize: 12.5,
        lineHeight: 1.3,
        color: NORI,
    },
    // react-pdf resolves lineHeight against the fontSize of the same style, or 18 pt without one.
    stepText: { flex: 1, fontSize: 10.5, lineHeight: 1.45 },
    cookNotes: { marginTop: mm(4), paddingTop: mm(4), borderTopWidth: 0.6, borderTopColor: LINE },
    cookNotesTitle: { fontWeight: 700, fontSize: 11, marginBottom: mm(1.5) },
    cookNote: { fontSize: 8.5, lineHeight: 1.35, marginBottom: mm(1.5) },
    footer: {
        marginTop: mm(9),
        paddingTop: mm(4),
        borderTopWidth: 0.6,
        borderTopColor: LINE,
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "flex-end",
    },
    source: { flexDirection: "row", alignItems: "flex-end" },
    sourceText: { marginRight: mm(3), fontSize: 8, lineHeight: 1.35, color: MUTED, textAlign: "right" },
    sourceLabel: { fontWeight: 600, color: INK },
});

type LogoPath = { fill: string; translateX: number; d: string };

let logoPaths: LogoPath[] | null = null;

function readLogoPaths(): LogoPath[] {
    logoPaths ??= Array.from(
        readFileSync(LOGO_PATH, "utf8").matchAll(
            /<path fill="(#[0-9A-Fa-f]+)"(?: transform="translate\(([-\d.]+) 0\)")? d="([^"]+)"/g,
        ),
        ([, fill, translateX, d]) => ({ fill, translateX: Number(translateX ?? 0), d }),
    );
    return logoPaths;
}

const UPLOADED_PHOTO = /^\/uploads\/([^/]+)$/;

// react-pdf reads only JPEG and PNG, and uploads are WebP. A photo from another host is left out rather than fetched.
async function loadPhoto(image: string | null): Promise<Buffer | null> {
    const filename = image ? UPLOADED_PHOTO.exec(image)?.[1] : undefined;
    const filePath = filename ? resolveUploadPath(filename) : null;
    if (!filePath) return null;
    try {
        return await sharp(filePath).rotate().resize(600, 600, { fit: "cover" }).jpeg({ quality: 82 }).toBuffer();
    } catch {
        return null;
    }
}

function UmaiLogo() {
    const height = mm(7);
    return (
        <Svg viewBox="0 0 740 256" style={{ width: (height * 740) / 256, height }}>
            {readLogoPaths().map((logoPath, index) => (
                <G key={index} transform={`translate(${logoPath.translateX} 0)`}>
                    <Path d={logoPath.d} fill={logoPath.fill} />
                </G>
            ))}
        </Svg>
    );
}

function SourceQr({ sourceUrl }: { sourceUrl: string }) {
    const { size, d } = sourceQrPath(sourceUrl);
    return (
        <Svg viewBox={`0 0 ${size} ${size}`} style={{ width: mm(22), height: mm(22) }}>
            <Path d={d} fill={INK} />
        </Svg>
    );
}

function IngredientRows({ ingredients, portionsFactor }: { ingredients: Ingredient[]; portionsFactor: number }) {
    return ingredients.map((ingredient, index) => (
        <View
            key={ingredient.id}
            wrap={false}
            style={[styles.ingredient, index === ingredients.length - 1 ? styles.lastIngredient : {}]}
        >
            <View style={styles.tickCircle} />
            <View style={styles.ingredientText}>
                <Text>
                    <Text style={styles.bold}>{scaledQuantity(ingredient, portionsFactor)}</Text> {ingredient.name}
                </Text>
                {ingredient.note && <Text style={styles.note}>{scaledPlainText(ingredient.note, portionsFactor)}</Text>}
            </View>
        </View>
    ));
}

function StepList({
    steps,
    portionsFactor,
    style,
}: {
    steps: Step[];
    portionsFactor: number;
    style: ComponentProps<typeof View>["style"];
}) {
    if (steps.length === 0) return null;
    return (
        <View style={style}>
            <Text style={styles.sectionTitle}>Postup</Text>
            {steps.map((step, index) => (
                <View key={step.id} style={styles.step} minPresenceAhead={mm(10)}>
                    <Text style={styles.stepNumber}>{index + 1}</Text>
                    <Text style={styles.stepText}>{scaledPlainText(step.content, portionsFactor).trim()}</Text>
                </View>
            ))}
        </View>
    );
}

function RecipePdfDocument({
    recipe,
    portions,
    photo,
}: {
    recipe: RecipeWithDetails;
    portions: number;
    photo: Buffer | null;
}) {
    const portionsFactor = portions / recipe.portions;
    const source = describeSourceLink(recipe.sourceUrl);
    const meta = [formatPortions(portions), recipe.prepTime ? formatPrepTime(recipe.prepTime) : null].filter(Boolean);
    const wideIngredientList = usesWideIngredientList(recipe.ingredients.length);

    return (
        <Document title={printTitle(recipe.name)} author="Umai" language="cs">
            <Page size="A4" style={styles.page}>
                <View style={styles.header}>
                    <View style={styles.titleColumn}>
                        <Text style={styles.title}>{recipe.name}</Text>
                        <Text style={styles.meta}>{meta.join(" · ")}</Text>
                        {recipe.tags.length > 0 && <Text style={styles.tags}>{recipe.tags.join(" · ")}</Text>}
                    </View>
                    {/* eslint-disable-next-line jsx-a11y/alt-text -- a react-pdf Image, not an HTML img */}
                    {photo && <Image src={{ data: photo, format: "jpg" }} style={styles.photo} />}
                </View>

                <View style={styles.accent} />

                {wideIngredientList ? (
                    <View style={styles.body}>
                        <Text style={styles.sectionTitle}>Suroviny</Text>
                        <View style={styles.ingredientColumns}>
                            {splitIntoTwoColumns(recipe.ingredients).map((column, index) => (
                                <View key={index} style={index === 0 ? styles.firstIngredientColumn : styles.column}>
                                    <IngredientRows ingredients={column} portionsFactor={portionsFactor} />
                                </View>
                            ))}
                        </View>
                        <StepList steps={recipe.steps} portionsFactor={portionsFactor} style={styles.stepsBelow} />
                    </View>
                ) : (
                    <View style={[styles.body, styles.besideEachOther]}>
                        {recipe.ingredients.length > 0 && (
                            <View style={styles.ingredients}>
                                <Text style={styles.sectionTitle}>Suroviny</Text>
                                <IngredientRows ingredients={recipe.ingredients} portionsFactor={portionsFactor} />
                            </View>
                        )}
                        <StepList steps={recipe.steps} portionsFactor={portionsFactor} style={styles.column} />
                    </View>
                )}

                {recipe.cookNotes.length > 0 && (
                    <View style={styles.cookNotes} wrap={false}>
                        <Text style={styles.cookNotesTitle}>Poznámky na příště</Text>
                        {recipe.cookNotes.map((note) => (
                            <Text key={note.cookId} style={styles.cookNote}>
                                <Text style={{ color: MUTED }}>{formatPragueDate(note.cookedAt)}: </Text>
                                {note.note}
                            </Text>
                        ))}
                    </View>
                )}

                <View style={styles.footer} wrap={false}>
                    <UmaiLogo />
                    {source && recipe.sourceUrl && (
                        <View style={styles.source}>
                            <View style={styles.sourceText}>
                                <Text style={styles.sourceLabel}>Zdroj: {source.label}</Text>
                                <Text>{shortSourceUrl(source.href)}</Text>
                            </View>
                            <SourceQr sourceUrl={recipe.sourceUrl} />
                        </View>
                    )}
                </View>
            </Page>
        </Document>
    );
}

export async function renderRecipePdf(
    recipe: RecipeWithDetails,
    { portions, showPhoto }: { portions: number; showPhoto: boolean },
): Promise<Buffer> {
    const photo = showPhoto ? await loadPhoto(recipe.image) : null;
    return renderToBuffer(<RecipePdfDocument recipe={recipe} portions={portions} photo={photo} />);
}
