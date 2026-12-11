# IRAQ LAB | مختبر العراق

[جرّب المختبر | Open the lab](https://vantyric.github.io/IRAQ-LAB/) · [الإصدارات | Releases](https://github.com/Vantyric/IRAQ-LAB/releases) · [العربية](#العربية) · [English](#english)

![محطة المعايرة والترشيح أثناء التشغيل | Volumetric and filtration bench in use](docs/screenshots/volumetric.png)

## العربية

مختبر العراق منصة علمية تعليمية بالعربية والإنجليزية. فيها 180 تجربة حسابية ضمن 30 مجالاً، ومختبرات ثلاثية الأبعاد تسمح للطالب يمسك الأداة ويركّبها ويقيس، ثم يشخّص الخطأ ويعيد التجربة.

| المختبر | ما تستطيع تجربته |
| --- | --- |
| الإلكترونيات | لوحة 830 نقطة، توصيل وأسلاك ومجسات، مصدر DC ومولّد إشارات، ملتيميتر وراسم بقناتين. تدعم النماذج التعليمية RC وRL وRLC والثنائيات وNMOS وNPN ضمن حدود موثقة |
| الكيمياء | سكب ونقل حجمي وقياس pH وحرارة، ومعايرة وترشيح ومحاليل منظمة افتراضية |
| المجهر والطرد المركزي | شرائح تعليمية اصطناعية مع تركيز وقياس أبعاد، ودوّار بقفل موازنة مع منحنيات فصل |
| الكتالوج والاستوديو | نماذج حسابية، دوائر خطية وعُقد علمية، وتقارير وملفات قابلة للاستيراد والتصدير |

1. افتح الموقع واختر «المختبرات» أو إحدى المحطات ثلاثية الأبعاد.
2. ركّب الأدوات بالماوس أو استخدم خيارات لوحة المفاتيح المتاحة في لوحة المحطة. راجع رسائل التحقق عند رفض إجراء.
3. قارن القياسات بالقيم المرجعية، واحفظ التقرير أو صدّره. النسخ الاحتياطية الشخصية تُصدّر من الإعدادات.

الموقع العام يشغّل المختبرات والمحاكاة وجولات التعلم داخل المتصفح. الصفوف وحساباتها وقاعدتها SQLite، وتكامل Ollama الاختياري، تُشغَّل من الخادم المحلي المضمّن. بعد اكتمال تثبيت التخزين الأول يمكن فتح التجارب الفردية دون اتصال في المتصفحات الداعمة. [دليل الاستخدام](docs/V9-GUIDE.md) · [التجارب الـ180](docs/CATALOG.md) · [نتائج وحدود V9](docs/V9-REPORT.md)

## English

IRAQ LAB is a bilingual science learning platform with 180 computational experiments across 30 subject areas and hands-on 3D workbenches. Assemble circuits, pour and filter virtual liquids, measure specimens, or balance a centrifuge. Save results, export reports, and repeat an experiment with a different setup.

1. Open the public lab and choose the experiment catalog or a 3D station.
2. Move or attach an instrument, run the experiment, and read the measurements. Station panels provide keyboard alternatives.
3. Compare the results with the documented reference range. Save your session or export a report and backup.

The browser edition includes the experiments, offline cache, and individual workflows. Local classroom accounts and SQLite storage, plus optional Ollama integration, run with the included Node server. The models are educational approximations. The centrifuge and microscopy specimens are synthetic. Advanced analog instruments and digital logic on the 3D breadboard remain in development. [User and developer guide](docs/PUBLIC-GUIDE.md) · [Scientific models](docs/V9-SCIENTIFIC-VALIDATION.md) · [Known limitations](docs/MASTER_REQUIREMENTS_MATRIX.md)

## التشغيل والتطوير | Run and develop

Requires Node.js 24 and npm. Blender is needed only to edit or re-export the original models.

```sh
git clone https://github.com/Vantyric/IRAQ-LAB.git
cd IRAQ-LAB
npm ci
npm test
npm run build
npm start
```

[Open the local server](http://127.0.0.1:4173/). The runnable release ZIP already contains the browser build and can start with `npm start` after extraction. Individual experiments and GLB models load at the GitHub Pages project path. [دليل التطوير والاسترجاع | Development and recovery](docs/PUBLIC-GUIDE.md) · [المساهمة | Contributing](CONTRIBUTING.md) · [التحديثات | Changelog](CHANGELOG.md)

| المسار | Purpose |
| --- | --- |
| `app/catalog/` | Bilingual experiments, equations and reference data |
| `app/immersive/` and `app/omega/` | 3D stations, instruments and simulation logic |
| `assets/blender/` and `public/assets/` | Editable Blender models and shipped GLBs |
| `scripts/` and `tests/` | Build, local server, export pipeline and validation |
| `docs/` | Guides, evidence and scientific validation |

![تركيب ترانزستور على لوحة التجارب | Hand-wired NMOS breadboard](docs/screenshots/electronics.png)

## الترخيص | License

MIT applies to the project's original contributions to the extent rights subsist. Third-party components retain their own MIT notices. The abstract landing image was generated for the project, as documented in the asset credits. [MIT](LICENSE) · [Dependencies and asset credits](docs/DEPENDENCIES.md)
