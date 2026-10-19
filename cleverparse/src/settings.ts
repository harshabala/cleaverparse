export interface CleverParseSettings {
    liteParsePath: string; // full path to 'lit' if not in PATH
    defaultInputFolder: string;
    defaultOutputFolder: string;
    enableOCR: boolean;
    ocrLanguage: string;
    insertPageMarkers: boolean;
    enableSmartProperties: boolean;
    overwriteMode: boolean;
    saveJsonSidecar: boolean;
    templaterTemplateName: string;
    openNoteAfterIngest: boolean;
    // smart properties toggles
    enableDetectedTitle: boolean;
    enableDocumentAuthor: boolean;
    enableDocumentCreated: boolean;
    enableDocumentModified: boolean;
    enableLanguage: boolean;
    enableHasTables: boolean;
    enableConfidenceScore: boolean;
}

export const DEFAULT_SETTINGS: CleverParseSettings = {
    liteParsePath: "lit", // assumes global install
    defaultInputFolder: "_inbox/docs",
    defaultOutputFolder: "_parsed/docs",
    enableOCR: true,
    ocrLanguage: "eng",
    insertPageMarkers: true,
    enableSmartProperties: true,
    overwriteMode: false,
    saveJsonSidecar: false,
    templaterTemplateName: "",
    openNoteAfterIngest: true,
    enableDetectedTitle: true,
    enableDocumentAuthor: true,
    enableDocumentCreated: true,
    enableDocumentModified: true,
    enableLanguage: true,
    enableHasTables: true,
    enableConfidenceScore: true,
};
