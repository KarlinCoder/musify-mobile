import type { CodegenConfig } from "@graphql-codegen/cli";

const config: CodegenConfig = {
  overwrite: true,
  schema: "./src/graphql/schema.graphql",
  documents: ["./src/graphql/queries/*.graphql", "./src/graphql/mutations/*.graphql"],
  generates: {
    "./src/graphql/generated/index.ts": {
      plugins: ["typescript-operations", "typed-document-node"],
    },
  },
};

export default config;