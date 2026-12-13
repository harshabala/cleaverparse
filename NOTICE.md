# Notice

CleverParse is licensed under the MIT License (see [LICENSE](LICENSE)).

## Third-party software

CleverParse does not vendor or bundle LiteParse. It runs the separately
installed LiteParse CLI (`lit`) as a local process.

- **LiteParse** (`@llamaindex/liteparse`), by The LlamaIndex Project,
  Apache License 2.0. https://github.com/run-llama/liteparse
- LiteParse's OCR uses **Tesseract**, which downloads language data on first use.

The committed `main.js` is built with esbuild from the sources in `cleverparse/src/`
only; the `obsidian` and Node built-in modules are external.
