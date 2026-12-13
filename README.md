# Intro Chemistry Question Bank

A collection of 1,522 introductory chemistry practice questions. Each question includes its answer, worked steps, and a teaching explanation. Multiple-choice items include their options and feedback for distractors. Diagrams are included with the questions and solutions that use them.

| Topic | Questions |
| --- | ---: |
| [Atomic structure and periodic trends](questions/atomic.json) | 205 |
| [Composition and chemical formulas](questions/composition.json) | 262 |
| [Nomenclature and ions](questions/naming.json) | 269 |
| [Bonding and dipoles](questions/bonding.json) | 114 |
| [Lewis structures](questions/lewis.json) | 163 |
| [Skeletal structures](questions/organic.json) | 97 |
| [VSEPR](questions/vsepr.json) | 106 |
| [Intermolecular forces](questions/imf.json) | 129 |
| [Stoichiometry and units](questions/stoich.json) | 177 |

## Use the bank

Each topic file is a UTF-8 JSON array. Fields shared by every question are `id`, `topic`, `type`, `prompt`, `answer`, `solution`, and `explanation`. Types are `mc` (multiple-choice), `typed` (write an answer), and `workout` (show your work). Some records also include skill and difficulty labels, accepted variants, numeric criteria, a rubric, or wrong-answer feedback.

`visual` is the question diagram, `comparisonVisual` is an additional diagram, and `modelVisual` shows a worked answer. Each is a complete SVG string that can be saved as an `.svg` file. [The manifest](questions/manifest.json) lists counts and SHA-256 checksums for the topic files.

## Validate the bank

Run the test suite with Node (18 or newer). It verifies that every topic file parses, that each record keeps its required fields and a well-formed `id`, that multiple-choice answers match their options, that `numeric` grading objects and diagram fields are shaped correctly, and that the [manifest](questions/manifest.json) agrees with the data. It installs nothing and runs in seconds.

```
node --test
```

## Help improve it

Pick a few questions and solve them from the prompt, choices, and any question diagrams. Then check the answer and worked steps. Wrong keys, missing assumptions, ambiguous units, and valid answers the key overlooks are all useful findings.

[Open a question correction](https://github.com/cables719/intro-chemistry-question-bank/issues/new?template=question-correction.md) with the question ID, your reasoning, and the correction you propose. For a repeated error, group the affected IDs in one issue.
