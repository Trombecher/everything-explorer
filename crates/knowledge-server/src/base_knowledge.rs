use everything::base::BASE;
use serde::Serialize;

use crate::wire::JsonObject;

/// All properties that the base knowledge declares about one subject atom.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BaseKnowledgeAtom {
    pub atom: String,
    pub objects: Vec<JsonObject>,
}

/// Returns the base knowledge grouped by subject atom.
///
/// The atoms are decimal strings because atom ids exceed the safe integer
/// range of JavaScript. The frontend generator emits this data as a TypeScript
/// module so that the UI can add the complete base knowledge with one action.
#[must_use]
pub fn base_knowledge_atoms() -> Vec<BaseKnowledgeAtom> {
    BASE.map
        .iter()
        .map(|(atom, properties)| BaseKnowledgeAtom {
            atom: atom.0.to_string(),
            objects: properties
                .clone()
                .into_iter()
                .map(JsonObject::from)
                .collect(),
        })
        .collect()
}
