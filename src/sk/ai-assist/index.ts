/** Public barrel export for the copy/paste AI assist module. */
export * from "./types";
export * from "./clipboard";
export * from "./registry";
export * from "./skBuildPrompt";
export * from "./skExtractJson";
export * from "./skValidateAiResult";
export * from "./skApplyAiResult";
export * from "./SkAiAssistButton";
export * from "./SkAiPromptForm";
export * from "./SkAiResponseWizard";
export { classifyTask } from "./tasks/classify";
export { translateTask } from "./tasks/translate";
export { cleanDataTask } from "./tasks/cleanData";
export { extractFieldsTask } from "./tasks/extractFields";
export { suggestPartsTask } from "./tasks/suggestParts";
