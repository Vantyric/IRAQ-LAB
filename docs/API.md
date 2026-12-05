# عقد API المحلي

يُفعّل بـ `IRAQ_LAB_SCHOOL=1`. GET `/api/status` يكشف التفعيل. GET `/api/dashboard` يحتاج جلسة ويعيد بيانات تقيد حسب الدور. POST يستهلك JSON أصغر من 32 KiB ويتحقق من أصل الطلب.

| الإجراء POST تحت /api/ | الدور | عناصر JSON |
| --- | --- | --- |
| login | أي مستخدم محلي | name, password |
| logout | جلسة صالحة | {} |
| users | مدير | name, password, role |
| deactivate | مدير | user |
| departments | مدير | title |
| classes | مدير | department, teacher, title |
| members | مدرس الصف | class, student (username) |
| tasks | مدرس الصف | class, model, title, instructions |
| submit | طالب ملحق بالصف | task, result |
| grade | مدرس الصف | submission, score, feedback |

المعرّفات الرقمية أعداد صحيحة موجبة. الحقول النصية UTF-8. HTTP 401 للجلسات الناقصة، 403 للدور أو الأصل، 404 للسجل غير المرئي، 409 لتعارض حالة، 429 لمحاولات الدخول المتكررة. الطلب الناجح يعيد JSON.
