# RibbonX v1.3.0

اقفل Obsidian أو اعمل Disable للبلجن الأول. لو الفولت في Documents/Obsidian Vault والملف في Downloads:

```bash
unzip -o "$HOME/Downloads/Obsidian-Manual-Paragraph-Direction-v1.3.0.zip" \
-d "$HOME/Documents/Obsidian Vault/.obsidian/plugins"
```

افتح Obsidian وفعّل البلجن. متحذفش فولدر البلجن أو ملف data.json أثناء التحديث عشان تفضل المفضلات والإعدادات محفوظة.

## الاستخدام

الشريط فيه: B، Font Family، Font Size، Font Color، Text Alignment. الـ RTL والـ LTR موجودين جوا Text Alignment.

حدد الكلمة أو النص ثم غير الخط نفسه أو الحجم أو اللون أو Bold. الاتجاه والمحاذاة للسطور المحددة فقط.

قائمة Font Family وقائمة Font Color:
- كليك يمين على أي فونت أو لون: Add to Favorites أو Remove from Favorites أو Remove from list.
- المفضلات بتظهر فوق، وFavorites only بتخلي القائمة تعرض المفضلة بس.
- Restore removed بترجع العنصر اللي أخفيته.
- إخفاء عنصر من القائمة مش بيمسح الفونت من الجهاز، ولا بيغير النوتس بتاعتك.
- لو فونت عندك مش موجود، اكتب اسمه بالضبط في Installed font name واضغط Add. البلجن مش بيثبت خطوط جديدة؛ لازم يكون الخط موجود على الجهاز.

التنسيقات القديمة محفوظة. نجحت 40 اختبارات آلية لكن يلزم تجربة الواجهة داخل تطبيق Obsidian الحقيقي.
