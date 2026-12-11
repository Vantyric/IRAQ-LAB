# Public edition and recovery | دليل النسخة العامة والاسترجاع

## الاستخدام | Use

- Open [IRAQ LAB](https://vantyric.github.io/IRAQ-LAB/) and check the language toggle. From the catalog, select a lab and compare outputs with the experiment's reference values. افتح الكتالوج، اختر المختبر وقارن النتائج مع القيم المرجعية.
- Enter a 3D station for direct manipulation. The circuit station supports wiring and grounded DC measurements, including educational semiconductor models. The chemistry station supports virtual liquid handling, and the microscope and centrifuge record observations. تفاصيل الخطوات ومسارات التحكم في [دليل V9](V9-GUIDE.md).
- Save or export from the relevant station. Export a JSON backup before moving between the public site and a local server. بيانات المتصفح مرتبطة بالأصل، لذلك استخدم النسخ الاحتياطية لنقلها.

## Develop and contribute | التطوير والمساهمة

Install Node.js 24 and run `npm ci`, `npm test`, `npm run build`, and `npm start`. Edit calculations in `app/catalog/` and keep the calculation independent of browser code. Add bilingual labels, stated units and assumptions, and an independent expected value. Regenerate the catalog with `node scripts/catalog-report.mjs > docs/CATALOG.md`. Submit changes with the affected tests and a brief description of the method. [Contributing](../CONTRIBUTING.md) · [Architecture](../ARCHITECTURE.md) · [Developer reference](DEVELOPER.md)

ملفات التحرير في `assets/blender/`. عدّل الأصل ثم صدّر GLB باستخدام `node scripts/export-assets.mjs` وراجع اتصال نقاط الإمساك والتحكم داخل المشهد. The original Blender scenes and generated GLBs are versioned together. [Asset manifest](asset-manifests/V9.md)

اختيار وضع الصف على جهازك يتطلب خادم Node وقاعدة SQLite. Ubuntu/macOS/Windows users can start the browser edition locally with Node 24. The optional classroom server is for loopback or its configured private TLS network. Use an isolated, institution-managed Node host for a classroom installation. [Local classroom API](API.md) · [Private LAN and Ollama setup](OMEGA.md) · [Privacy](../PRIVACY.md)

## Restore from GitHub | الاسترجاع

```sh
git clone https://github.com/Vantyric/IRAQ-LAB.git
cd IRAQ-LAB
git fetch --tags
git switch --detach v9.0.0-preview.2
npm ci
npm test
npm run build
npm start
```

The corresponding [GitHub Release](https://github.com/Vantyric/IRAQ-LAB/releases/tag/v9.0.0-preview.2) contains the runnable ZIP and SHA-256 checksum. Extract the ZIP, enter its project directory, and run `npm start` for the shipped build. Git branches and tags retain the prior source milestones and editable assets. Publication uses contributor-neutral commit metadata. تاريخ التطوير يحتفظ بتسلسل التزامات ومحتوى الإصدارات والفروع، مع هوية مشروع موحّدة في بيانات Git.

## Validation and limitations | التحقق والقيود

See [the V9 report](V9-REPORT.md), [scientific validation](V9-SCIENTIFIC-VALIDATION.md), [security review](V9-SECURITY.md), and [requirement matrix](MASTER_REQUIREMENTS_MATRIX.md). V9 remains a Preview. The prior continuous-hour V9 run was interrupted by device sleep and visual reference approval is pending. Development status and the validation for this public build appear in the Release and GitHub Actions.
