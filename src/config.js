/**
 * Ancestry folder → language map, supplied by the client.
 * Key   = folder path prefix (matches story.full_slug)
 * Value = Storyblok language code for that folder
 *
 * In Storyblok's API, the default language is an empty string "".
 * All entries here are real language codes that exist in the space.
 */
const ANCESTRY_FOLDERS = {
  "de-ch": "de-ch",
  "fr-ch": "fr-ch",
  "it-ch": "it-ch",
  "en-ch": "en-ch",
  "es-es": "es-es",
  "nl-nl": "nl-nl",
  "en-nl": "en-nl",
  "nl-be": "nl-be",
  "en-be": "en-be",
  "fr-be": "fr-be",
  "pl-pl": "pl-pl",
  "nb-no": "nb-no",
  "en-no": "en-no",
  "pt-global": "pt-global",
  "fr-global": "fr-global",
  "it-global": "it-global",
  "de-global": "de-global",
  "sv-global": "sv-global",
  "en-global": "en-global",
  "es-global": "es-global",
  "sv-se": "sv-se",
  "it-it": "it-it",
  "de-de": "de-de",
  "fr-fr": "fr-fr",
  "es-mx": "es-mx",
  "en-au": "en-au",
  "fr-ca": "fr-ca",
  "en-ca": "en-ca",
  "en-gb": "en-gb",
  "es-us": "es-us",
  "en-us": "en-us",
  "en-nz": "en-nz",
  "en-ie": "en-ie",
  "da-dk": "da-dk",
  "en-dk": "en-dk",
  "fi-fi": "fi-fi",
  "sv-fi": "sv-fi",
};

/** Entries in the shape expectedLanguage() consumes: [{ name, value }] */
export const FOLDER_ENTRIES = [
  ...Object.entries(ANCESTRY_FOLDERS).map(([folder, lang]) => ({
    name: folder,
    value: lang,
  })),
  { name: "*", value: "default" }, // root-level stories → space default language
];
