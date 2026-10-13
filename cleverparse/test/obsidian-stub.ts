// Minimal stand-in so modules that import "obsidian" can be loaded under Node.
export class FileSystemAdapter {}
export class TFile {}
export class TFolder {}
export class Notice {}
export class Modal {}
export class Plugin {}
export class PluginSettingTab {}
export class Setting {}
export class AbstractInputSuggest {}
export const normalizePath = (p: string) => p;
