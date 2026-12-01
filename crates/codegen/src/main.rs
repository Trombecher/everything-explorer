use std::{
    collections::HashMap,
    env,
    error::Error,
    fs,
    path::{Path, PathBuf},
    process::ExitCode,
};

use everything::model::{Atom, KnownAtom};
use everything_server::BaseKnowledge;
use serde::Serialize;
use serde_json::Value;

use crate::base_knowledge::base_knowledge_atoms;

mod base_knowledge;

/// The base knowledge module relative to the workspace root.
const BASE_KNOWLEDGE_OUTPUT: &str = "../../src/generated/baseKnowledge.ts";

/// The atom constants module relative to the workspace root.
const ATOMS_OUTPUT: &str = "../../src/model/atoms.ts";

const USAGE: &str = "\
Usage: codegen [COMMAND]

Generate the frontend modules that mirror data of the Everything backend.

Commands:
  all             Generate every module (default).
  base-knowledge  Generate the base knowledge module.
  atoms           Generate the built-in atom constants module.

Options:
  -h, --help      Show this help.
";

#[derive(Clone, Copy, PartialEq, Eq)]
enum Command {
    All,
    BaseKnowledge,
    Atoms,
}

fn main() -> ExitCode {
    let command = match parse_args(env::args().skip(1)) {
        Ok(command) => command,
        Err(message) => {
            eprintln!("codegen: {message}");
            eprintln!();
            eprint!("{USAGE}");
            return ExitCode::FAILURE;
        }
    };

    match run(command) {
        Ok(()) => ExitCode::SUCCESS,
        Err(error) => {
            eprintln!("codegen: {error}");
            ExitCode::FAILURE
        }
    }
}

fn parse_args(args: impl Iterator<Item = String>) -> Result<Command, String> {
    let mut command = Command::All;

    for arg in args {
        match arg.as_str() {
            "-h" | "--help" => {
                print!("{USAGE}");
                std::process::exit(0);
            }
            "all" => command = Command::All,
            "base-knowledge" => command = Command::BaseKnowledge,
            "atoms" => command = Command::Atoms,
            _ if arg.starts_with('-') => {
                return Err(format!("unknown option: {arg}"));
            }
            _ => return Err(format!("unknown command: {arg}")),
        }
    }

    Ok(command)
}

fn run(command: Command) -> Result<(), Box<dyn Error>> {
    for (path, source) in generated_modules(command) {
        if let Some(parent) = path.parent() {
            fs::create_dir_all(parent)?;
        }

        fs::write(&path, source)?;
        println!("wrote {}", path.display());
    }

    Ok(())
}

/// Returns the path and source of every module selected by the command.
fn generated_modules(command: Command) -> Vec<(PathBuf, String)> {
    let mut modules = Vec::new();

    if matches!(command, Command::All | Command::BaseKnowledge) {
        modules.push((output_path(BASE_KNOWLEDGE_OUTPUT), base_knowledge_source()));
    }

    if matches!(command, Command::All | Command::Atoms) {
        modules.push((output_path(ATOMS_OUTPUT), atoms_source()));
    }

    modules
}

fn output_path(relative: &str) -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR")).join(relative)
}

/// One subject atom and the dictionary ids of all its properties.
type EncodedGroup = (usize, Vec<usize>);

/// The dictionary-packed representation of both base knowledge variants.
///
/// Atoms and subobjects repeat heavily in the base knowledge. This encoding
/// interns atoms into `atoms` and every distinct (sub)object into `dict`, so the
/// generated module stores each of them once and references them by index.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct EncodedBaseKnowledge {
    atoms: Vec<String>,
    dict: Vec<Value>,
    base: Vec<EncodedGroup>,
    with_names: Vec<EncodedGroup>,
}

#[derive(Default)]
struct BaseKnowledgeEncoder {
    atoms: Vec<String>,
    atom_indices: HashMap<String, usize>,
    dict: Vec<Value>,
    dict_indices: HashMap<String, usize>,
}

impl BaseKnowledgeEncoder {
    /// Encodes one serialized base knowledge, returning its groups.
    fn encode_groups(&mut self, groups: &Value) -> Vec<EncodedGroup> {
        groups
            .as_array()
            .expect("the base knowledge is an array")
            .iter()
            .map(|group| {
                let atom = group["atom"].as_str().expect("the atom is a string");
                let atom = self.atom_index(atom);
                let objects = group["objects"]
                    .as_array()
                    .expect("the objects are an array")
                    .iter()
                    .map(|object| self.intern(object))
                    .collect();

                (atom, objects)
            })
            .collect()
    }

    /// Returns the index of the atom, adding it to the atom table if needed.
    fn atom_index(&mut self, atom: &str) -> usize {
        if let Some(&index) = self.atom_indices.get(atom) {
            return index;
        }

        let index = self.atoms.len();
        self.atom_indices.insert(atom.to_owned(), index);
        self.atoms.push(atom.to_owned());
        index
    }

    /// Interns an object and returns its dictionary index.
    ///
    /// Children are interned before their parent, so every node only references
    /// nodes with a smaller index and the dictionary can be decoded in one pass.
    fn intern(&mut self, object: &Value) -> usize {
        let node = match object["type"].as_str().expect("the object has a type") {
            "atom" => {
                let atom = object["value"].as_str().expect("the atom is a string");
                Value::Array(vec![0.into(), Value::from(self.atom_index(atom) as u64)])
            }
            "integer" => Value::Array(vec![1.into(), object["value"].clone()]),
            "character" => Value::Array(vec![2.into(), object["value"].clone()]),
            "byte" => Value::Array(vec![3.into(), object["value"].clone()]),
            "text" => Value::Array(vec![4.into(), object["text"].clone()]),
            "construction" => {
                let constructor = self.intern(&object["constructor"]);
                let value = self.intern(&object["value"]);
                Value::Array(vec![
                    5.into(),
                    Value::from(constructor as u64),
                    Value::from(value as u64),
                ])
            }
            "composite" => {
                let properties = self.intern_sequence(&object["properties"]);
                Value::Array(vec![6.into(), properties.into()])
            }
            "set" => {
                let items = self.intern_sequence(&object["items"]);
                Value::Array(vec![7.into(), items.into()])
            }
            other => panic!("unknown object type: {other}"),
        };

        let key = node.to_string();
        if let Some(&index) = self.dict_indices.get(&key) {
            return index;
        }

        let index = self.dict.len();
        self.dict_indices.insert(key, index);
        self.dict.push(node);
        index
    }

    /// Interns all objects of the given array.
    fn intern_sequence(&mut self, objects: &Value) -> Vec<Value> {
        objects
            .as_array()
            .expect("the children are an array")
            .iter()
            .map(|object| Value::from(self.intern(object) as u64))
            .collect()
    }
}

fn base_knowledge_source() -> String {
    let mut encoder = BaseKnowledgeEncoder::default();
    let base = serialize_groups(BaseKnowledge::Base);
    let base = encoder.encode_groups(&base);
    let with_names = serialize_groups(BaseKnowledge::WithNames);
    let with_names = encoder.encode_groups(&with_names);
    let encoded = EncodedBaseKnowledge {
        atoms: encoder.atoms,
        dict: encoder.dict,
        base,
        with_names,
    };
    let payload = match serde_json::to_string(&encoded) {
        Ok(payload) => payload,
        Err(error) => panic!("cannot serialize the encoded base knowledge: {error}"),
    };

    let mut source = String::new();

    source.push_str(
        "// This file is generated by the `codegen` crate.\n\
         // Do not edit it manually; run `cargo run -p codegen`.\n\
         \n\
         import {\n\
         \x20   decodeBaseKnowledge,\n\
         \x20   type BaseKnowledgeAtom,\n\
         \x20   type EncodedBaseKnowledge,\n\
         } from \"@/model/baseKnowledgeCodec\";\n\
         \n\
         export type {BaseKnowledgeAtom};\n\
         \n\
         const encoded: EncodedBaseKnowledge = ",
    );
    source.push_str(&payload);
    source.push_str(
        ";\n\
         \n\
         const decoded = decodeBaseKnowledge(encoded);\n\
         \n\
         /**\n\
         \x20* The base knowledge of the Everything backend, grouped by subject atom.\n\
         \x20*/\n\
         export const baseKnowledge: readonly BaseKnowledgeAtom[] = decoded.base;\n\
         \n\
         /**\n\
         \x20* The base knowledge with names, a superset of `baseKnowledge`, grouped\n\
         \x20* by subject atom.\n\
         \x20*/\n\
         export const baseKnowledgeWithNames: readonly BaseKnowledgeAtom[] =\n\
         \x20   decoded.withNames;\n",
    );
    source
}

fn serialize_groups(base: BaseKnowledge) -> Value {
    match serde_json::to_value(base_knowledge_atoms(base)) {
        Ok(groups) => groups,
        Err(error) => panic!("cannot serialize the base knowledge: {error}"),
    }
}

fn atoms_source() -> String {
    let mut source = String::new();

    source.push_str(
        "// This file is generated by the `codegen` crate.\n\
         // Do not edit it manually; run `cargo run -p codegen`.\n\
         \n\
         import {ObjectType} from \".\";\n\
         import {frontendAtoms} from \"./atomExtras\";\n\
         import {CONTAINS_ATOM_VALUE} from \"./atomValues\";\n\
         \n\
         export {MAX_ATOM_ID, generateAtomId} from \"./atomId\";\n\
         \n\
         export type Atom = {\n\
         \x20   readonly type: typeof ObjectType.Atom;\n\
         \x20   readonly value: bigint;\n\
         };\n\
         \n\
         /**\n\
         \x20* The built-in atoms of the Everything backend.\n\
         \x20*/\n\
         export const Atom = {\n\
         \x20   ...frontendAtoms,\n",
    );

    for known in Atom::KNOWN_ATOMS {
        write_doc(known, &mut source);
        source.push_str("    ");
        source.push_str(&pascal_case(known.name));
        source.push_str(": {type: ObjectType.Atom, value: ");
        // `CONTAINS_ATOM_VALUE` lives in its own module so that the object model
        // helpers can use it without importing this module.
        if known.name == "contains" {
            source.push_str("CONTAINS_ATOM_VALUE");
        } else {
            source.push_str(&known.atom.0.to_string());
            source.push('n');
        }
        source.push_str("},\n");
    }

    source.push_str("} as const satisfies Record<string, Atom>;\n");
    source
}

fn write_doc(known: &KnownAtom, source: &mut String) {
    let doc = known.doc.trim_end();

    if doc.is_empty() {
        return;
    }

    source.push_str("    /**\n");
    for line in doc.lines() {
        let line = line.trim();

        if line.is_empty() {
            source.push_str("     *\n");
        } else {
            source.push_str("     * ");
            source.push_str(line);
            source.push('\n');
        }
    }
    source.push_str("     */\n");
}

/// Converts a snake case atom name into the pascal case TypeScript member name.
fn pascal_case(name: &str) -> String {
    let mut result = String::new();

    for part in name.split('_') {
        let mut characters = part.chars();
        if let Some(first) = characters.next() {
            result.extend(first.to_uppercase());
            result.extend(characters);
        }
    }

    result
}
