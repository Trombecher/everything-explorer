use everything::{
    base::{BASE, BASE_WITH_NAMES},
    knowledge::Knowledge,
};
use serde::Serialize;

use crate::wire::JsonObject;

/// One of the base knowledge sets shipped with the Everything backend.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum BaseKnowledge {
    /// The base knowledge that is required for a valid knowledge base.
    Base,
    /// The base knowledge with names, a superset of [`Self::Base`].
    WithNames,
}

impl BaseKnowledge {
    /// Returns the knowledge of this base.
    #[must_use]
    pub fn knowledge(self) -> &'static Knowledge {
        match self {
            Self::Base => &BASE,
            Self::WithNames => &BASE_WITH_NAMES,
        }
    }
}

/// All properties that the base knowledge declares about one subject atom.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BaseKnowledgeAtom {
    pub atom: String,
    pub objects: Vec<JsonObject>,
}

/// Returns a base knowledge grouped by subject atom.
///
/// The atoms are decimal strings because atom ids exceed the safe integer
/// range of JavaScript. The frontend generator emits this data as a TypeScript
/// module so that the UI can add a complete base knowledge with one action.
#[must_use]
pub fn base_knowledge_atoms(base: BaseKnowledge) -> Vec<BaseKnowledgeAtom> {
    base.knowledge()
        .map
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
