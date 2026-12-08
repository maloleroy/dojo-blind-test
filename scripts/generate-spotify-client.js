import { mkdir, readFile, rm, writeFile } from "fs/promises";

const openapi = JSON.parse(
  await readFile(new URL("../openapi.json", import.meta.url), "utf-8")
);

const targetDirectory = "src/lib/spotify/model";

async function generateSpotifyClient() {
  console.log("\nLaunched generate-spotify-client script");
  console.log("Generating Spotify client from OpenApi spec file...\n");
  await rm(targetDirectory, { recursive: true, force: true });
  await mkdir(targetDirectory, { recursive: true });

  const schemas = openapi.components.schemas;
  const typesToGenerate = Object.keys(schemas);

  await Promise.all(
    typesToGenerate.map((typeName) => generateType(typeName, schemas[typeName]))
  );
  console.log(`\nGenerated ${typesToGenerate.length} TypeScript model files in ${targetDirectory}.`);
}

async function generateType(typeName, typeSchema) {
  console.log(`Generating type ${typeName}...`);
  const generatedCode = getGeneratedCode(typeName, typeSchema);
  await writeFile(`${targetDirectory}/${typeName}.ts`, generatedCode, "utf-8");
}

function getGeneratedCode(typeName, typeSchema) {
  const imports = new Set();
  const generatedType = getGeneratedType(typeSchema, imports, typeName, 0);

  const importLines = [...imports].map(
    (imp) => `import { ${imp} } from "./${imp}";`
  );
  const header = importLines.length > 0 ? `${importLines.join("\n")}\n\n` : "";

  return `${header}export type ${typeName} = ${generatedType};\n`;
}

function formatPropName(key) {
  return /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(key) ? key : JSON.stringify(key);
}

function getGeneratedType(typeSchema, imports, currentTypeName, indentLevel = 0) {
  if (!typeSchema || typeof typeSchema !== "object") {
    return "unknown";
  }

  // 1. $ref: reference to another schema component
  if (typeSchema.$ref) {
    const refTypeName = typeSchema.$ref.split("/").pop();
    if (refTypeName && refTypeName !== currentTypeName) {
      imports.add(refTypeName);
    }
    return refTypeName;
  }

  // 2. oneOf: union of types (parenthesized to preserve precedence inside arrays)
  if (Array.isArray(typeSchema.oneOf) && typeSchema.oneOf.length > 0) {
    const unionParts = typeSchema.oneOf.map((sub) =>
      getGeneratedType(sub, imports, currentTypeName, indentLevel)
    );
    return `(${unionParts.join(" | ")})`;
  }

  // 3. allOf: intersection of types
  if (Array.isArray(typeSchema.allOf) && typeSchema.allOf.length > 0) {
    const intersectionParts = typeSchema.allOf.map((sub) =>
      getGeneratedType(sub, imports, currentTypeName, indentLevel)
    );
    return intersectionParts.join(" & ");
  }

  // 4. enum: literal union type
  if (Array.isArray(typeSchema.enum) && typeSchema.enum.length > 0) {
    return typeSchema.enum.map((value) => JSON.stringify(value)).join(" | ");
  }

  const schemaType = typeSchema.type;

  switch (schemaType) {
    case "number":
    case "integer":
      return "number";
    case "string":
      return "string";
    case "boolean":
      return "boolean";
    case "array": {
      const itemType = getGeneratedType(
        typeSchema.items,
        imports,
        currentTypeName,
        indentLevel
      );
      return `${itemType}[]`;
    }
    case "object": {
      if (!typeSchema.properties) {
        return "Record<string, unknown>";
      }
      const requiredFields = new Set(typeSchema.required ?? []);
      const indent = "  ".repeat(indentLevel + 1);
      const closingIndent = "  ".repeat(indentLevel);
      const fields = Object.entries(typeSchema.properties).map(
        ([propName, propSchema]) => {
          const optionalMarker = requiredFields.has(propName) ? "" : "?";
          const propType = getGeneratedType(
            propSchema,
            imports,
            currentTypeName,
            indentLevel + 1
          );
          return `${indent}${formatPropName(propName)}${optionalMarker}: ${propType};`;
        }
      );
      return `{\n${fields.join("\n")}\n${closingIndent}}`;
    }
    default:
      return "unknown";
  }
}

generateSpotifyClient();
