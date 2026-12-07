Read README.md, then docs/PRODUCT_SPEC.md, docs/DECISIONS.md and docs/IMPLEMENTATION.md before changing anything.
Product rules: docs/PRODUCT_SPEC.md. Visual target: reference/demo/index.html.
Never reveal tests the person has not unlocked: the server decides visibility (src/server/service.js); the client holds no test content.
Never invent, edit or paraphrase test content: it lives in data/tests.json. The weave engine may add only the words listed in src/server/weave.js.
Open items in docs/DECISIONS.md need the owner; ask rather than guess.
Run `npm test` before committing.
