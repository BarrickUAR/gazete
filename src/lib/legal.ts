// Yasal metinler: KVKK aydınlatma metni, gizlilik ve çerez politikası, kullanım koşulları (site kuralları).
// Metinler panelden (Site ayarları › Yasal metinler) düzenlenir; burada yalnız başlangıç şablonu durur.
// Biçim: boş satırla ayrılan paragraflar, "## " ile başlayan satır ara başlık, "- " ile başlayan satırlar madde.
// ŞABLONDUR: yayına almadan önce hukuk danışmanına kontrol ettirilmelidir. Veri sorumlusunun kimlik/iletişim
// bilgisi metne gömülmez; Künye sayfasına yönlendirilir (tek kaynak, yanlış bilgi riski yok).
import type { Locale } from "@/i18n/config";

export type LegalDoc = "kvkk" | "privacy" | "terms";
export const LEGAL_DOCS: LegalDoc[] = ["kvkk", "privacy", "terms"];

export const LEGAL_SLUG: Record<LegalDoc, Record<Locale, string>> = {
  kvkk: { tr: "kvkk-aydinlatma-metni", en: "kvkk-privacy-notice", ar: "kvkk-privacy-notice" },
  privacy: { tr: "gizlilik-ve-cerez-politikasi", en: "privacy-and-cookies", ar: "privacy-and-cookies" },
  terms: { tr: "kullanim-kosullari", en: "terms-of-use", ar: "terms-of-use" },
};

export const LEGAL_TITLE: Record<LegalDoc, Record<Locale, string>> = {
  kvkk: { tr: "KVKK Aydınlatma Metni", en: "Personal Data Notice (KVKK)", ar: "إشعار حماية البيانات الشخصية" },
  privacy: { tr: "Gizlilik ve Çerez Politikası", en: "Privacy & Cookie Policy", ar: "سياسة الخصوصية وملفات تعريف الارتباط" },
  terms: { tr: "Kullanım Koşulları ve Site Kuralları", en: "Terms of Use", ar: "شروط الاستخدام" },
};

export const legalDocBySlug = (lang: Locale, slug: string) => LEGAL_DOCS.find((d) => LEGAL_SLUG[d][lang] === slug) ?? null;

export const DEFAULT_LEGAL: Record<LegalDoc, Record<Locale, string>> = {
  kvkk: {
    tr: `Bu metin, 6698 sayılı Kişisel Verilerin Korunması Kanunu'nun ("KVKK") 10. maddesi uyarınca, sitemizi kullanan okurlarımızı ve abonelerimizi kişisel verilerinin işlenmesi hakkında bilgilendirmek amacıyla hazırlanmıştır.

## Veri sorumlusu
Kişisel verileriniz, veri sorumlusu sıfatıyla sitenin imtiyaz sahibi tarafından işlenir. Veri sorumlusunun kimlik ve iletişim bilgileri Künye sayfasında yer alır.

## İşlenen kişisel veriler
- Kimlik ve iletişim bilgileri: ad soyad, e-posta adresi (üyelik, abonelik, bülten ve iletişim formu için)
- Müşteri işlem bilgileri: abonelik durumu, deneme ve yenileme tarihleri, fatura bilgileri. Kart bilgileriniz bizde tutulmaz; ödeme kuruluşu tarafından işlenir.
- İşlem güvenliği bilgileri: IP adresi, oturum ve giriş kayıtları, tarayıcı bilgisi
- Kullanıcı içerikleri: yorumlar, beğeniler ve iletişim formuyla gönderdiğiniz mesajlar
- Tercihler: dil, tema ve bildirim tercihleri

## İşleme amaçları
- Üyelik ve abonelik süreçlerinin yürütülmesi, abonelere özel içeriğe erişimin sağlanması
- Ödeme ve faturalandırma işlemlerinin yürütülmesi
- Bülten gönderimi (yalnız onay vermeniz hâlinde)
- Okur sorularına, haber ihbarlarına ve basın taleplerine yanıt verilmesi
- Bilgi güvenliğinin sağlanması, kötüye kullanımın önlenmesi
- Mevzuattan doğan yükümlülüklerin yerine getirilmesi (5651 sayılı Kanun dâhil)

## Hukuki sebepler
Kişisel verileriniz KVKK md. 5/2 kapsamında; bir sözleşmenin kurulması veya ifası (c), hukuki yükümlülüğün yerine getirilmesi (ç), bir hakkın tesisi, kullanılması veya korunması (e) ve meşru menfaatimiz (f) hukuki sebeplerine; bülten gönderimi bakımından ise açık rızanıza (md. 5/1) dayanılarak işlenir.

## Aktarım
Kişisel verileriniz yukarıdaki amaçlarla sınırlı olarak; ödeme kuruluşlarına, barındırma, veritabanı ve e-posta altyapısı hizmeti aldığımız tedarikçilere ve talep hâlinde yetkili kamu kurum ve kuruluşlarına aktarılabilir. Altyapı hizmet sağlayıcılarının sunucuları yurt dışında bulunabilir; bu aktarımlar KVKK md. 9'daki usullere uygun olarak yapılır.

## Toplama yöntemi
Verileriniz; üyelik, abonelik, bülten ve iletişim formları ile site kullanımınız sırasında elektronik ortamda otomatik ya da kısmen otomatik yollarla toplanır.

## Haklarınız
KVKK md. 11 uyarınca; kişisel verilerinizin işlenip işlenmediğini öğrenme, işlenmişse bilgi talep etme, işleme amacını ve amacına uygun kullanılıp kullanılmadığını öğrenme, aktarıldığı üçüncü kişileri bilme, eksik veya yanlış işlenmişse düzeltilmesini, şartları oluştuğunda silinmesini veya yok edilmesini isteme, itiraz etme ve zarara uğramanız hâlinde giderilmesini talep etme haklarına sahipsiniz.

Başvurularınızı Künye sayfasındaki iletişim adresine iletebilirsiniz. Başvurular en geç 30 gün içinde ücretsiz olarak sonuçlandırılır. Hesabınızı ve hesabınıza bağlı verileri Hesabım sayfasından da silebilirsiniz.`,
    en: `This notice is provided under Article 10 of Turkish Law No. 6698 on the Protection of Personal Data ("KVKK") to inform our readers and subscribers about how their personal data is processed.

## Data controller
Your personal data is processed by the publisher of this site as data controller. The controller's identity and contact details are listed on the Masthead page.

## Data we process
- Identity and contact data: name and email address (for accounts, subscriptions, the newsletter and the contact form)
- Customer transaction data: subscription status, trial and renewal dates, billing details. Card details are never stored by us; they are processed by the payment provider.
- Security data: IP address, session and sign-in logs, browser information
- User content: comments, likes and messages you send through the contact form
- Preferences: language, theme and notification settings

## Purposes
- Running accounts and subscriptions and giving subscribers access to members-only content
- Payments and invoicing
- Sending the newsletter (only with your consent)
- Answering reader questions, news tips and press requests
- Information security and abuse prevention
- Meeting legal obligations, including Law No. 5651

## Legal grounds
We process your data under KVKK Art. 5/2 — performance of a contract (c), legal obligation (ç), establishing, exercising or defending a right (e) and our legitimate interest (f) — and, for the newsletter, on the basis of your explicit consent (Art. 5/1).

## Transfers
Within these purposes only, data may be shared with payment providers, with suppliers of hosting, database and email infrastructure, and with competent public authorities upon request. Infrastructure providers may host servers outside Türkiye; such transfers follow the rules of KVKK Art. 9.

## How we collect data
Data is collected electronically, by automated or partly automated means, through account, subscription, newsletter and contact forms and while you use the site.

## Your rights
Under KVKK Art. 11 you may ask whether your data is processed, request information, learn the purpose and whether it is used accordingly, know the third parties it is shared with, request correction or deletion, object, and claim compensation for damages.

Send requests to the contact address on the Masthead page. Requests are answered free of charge within 30 days. You can also delete your account and its data from the Account page.`,
    ar: `يُقدَّم هذا الإشعار وفقًا للمادة 10 من القانون التركي رقم 6698 بشأن حماية البيانات الشخصية لإطلاع القرّاء والمشتركين على كيفية معالجة بياناتهم.

## المسؤول عن البيانات
يعالج صاحب امتياز الموقع بياناتك الشخصية بصفته مسؤولًا عن البيانات. ترد هوية المسؤول وبيانات الاتصال به في صفحة هيئة التحرير.

## البيانات التي نعالجها
- بيانات الهوية والاتصال: الاسم والبريد الإلكتروني
- بيانات الاشتراك والفوترة (لا نحتفظ ببيانات البطاقة؛ تعالجها مؤسسة الدفع)
- بيانات الأمان: عنوان IP وسجلات الدخول
- المحتوى الذي تنشره: التعليقات والرسائل
- التفضيلات: اللغة والمظهر والإشعارات

## الأغراض والأسس القانونية
نعالج البيانات لتشغيل الحسابات والاشتراكات والمدفوعات، وإرسال النشرة البريدية بموافقتك، والرد على الرسائل، وحماية أمن المعلومات، والوفاء بالالتزامات القانونية، استنادًا إلى المادة 5 من القانون.

## النقل
قد تُنقل البيانات إلى مؤسسات الدفع ومزودي البنية التحتية (وقد تكون خوادمهم خارج تركيا) وإلى الجهات الرسمية المختصة عند الطلب، وفق المادة 9.

## حقوقك
يحق لك بموجب المادة 11 معرفة ما إذا كانت بياناتك تُعالج، وطلب المعلومات أو التصحيح أو الحذف، والاعتراض، والمطالبة بالتعويض. أرسل طلبك إلى عنوان الاتصال في صفحة هيئة التحرير، ويُرد عليه خلال 30 يومًا مجانًا.`,
  },
  privacy: {
    tr: `Bu politika, sitemizi ziyaret ettiğinizde hangi bilgilerin toplandığını, çerezleri ve benzeri teknolojileri nasıl kullandığımızı açıklar. Kişisel verilerinizin işlenmesine ilişkin ayrıntılar KVKK Aydınlatma Metni'nde yer alır.

## Topladığımız bilgiler
Siteyi üye olmadan okuyabilirsiniz. Üye olduğunuzda, abone olduğunuzda, bültene kaydolduğunuzda ya da bize yazdığınızda verdiğiniz bilgileri yalnız bu işlemler için kullanırız. Okurlarımızın bilgilerini satmayız ve reklam amacıyla üçüncü kişilerle paylaşmayız.

## Çerezler ve tarayıcı depolaması
- Zorunlu çerezler: oturumunuzun açık kalması ve abonelere özel içeriğe erişim için kullanılır. Bu çerezler olmadan giriş yapılamaz.
- Tercih kayıtları: tema (açık/koyu), dil ve hava durumu için seçtiğiniz şehir tarayıcınızda saklanır; sunucumuza gönderilmez.
- Ödeme: abonelik ödemesi sırasında ödeme kuruluşu kendi güvenlik çerezlerini kullanabilir.

Sitede reklam ya da çapraz site takibi amacıyla çerez kullanılmaz. Tarayıcı ayarlarınızdan çerezleri silebilir veya engelleyebilirsiniz; zorunlu çerezleri engellerseniz oturum açamazsınız.

## Üçüncü taraf hizmetler
Piyasa verileri ve hava durumu bilgileri sunucumuz üzerinden alınır; bu hizmetlere tarayıcınızdan doğrudan bağlantı kurulmaz. Yazılara gömülü içerikler (ör. video, gönderi) ilgili platformun kendi gizlilik kurallarına tabidir.

## Güvenlik
Bağlantılar şifrelidir (HTTPS). Şifreniz geri döndürülemez biçimde saklanır; kart bilgileriniz bizde tutulmaz.

## Değişiklikler
Bu politika güncellendiğinde yeni metin bu sayfada yayımlanır.`,
    en: `This policy explains what information is collected when you visit our site and how we use cookies and similar technologies. Details on the processing of personal data are in the KVKK Privacy Notice.

## Information we collect
You can read the site without an account. When you sign up, subscribe, join the newsletter or write to us, we use the information you give only for that purpose. We never sell reader data or share it with third parties for advertising.

## Cookies and browser storage
- Essential cookies keep you signed in and unlock subscriber content. You cannot sign in without them.
- Preferences: theme (light/dark), language and the city you pick for the weather are stored in your browser and are not sent to our servers.
- Payments: during checkout the payment provider may set its own security cookies.

We do not use advertising or cross-site tracking cookies. You can delete or block cookies in your browser settings; blocking essential cookies prevents signing in.

## Third-party services
Market and weather data are fetched by our server; your browser does not connect to those services directly. Embedded content in articles (videos, posts) is governed by the respective platform's privacy rules.

## Security
Connections are encrypted (HTTPS). Passwords are stored in irreversible form and card details are never stored by us.

## Changes
When this policy changes, the new version is published on this page.`,
    ar: `توضح هذه السياسة المعلومات التي نجمعها عند زيارتك للموقع وكيف نستخدم ملفات تعريف الارتباط.

## المعلومات التي نجمعها
يمكنك القراءة دون حساب. نستخدم المعلومات التي تقدمها عند التسجيل أو الاشتراك أو مراسلتنا لهذا الغرض فقط، ولا نبيعها ولا نشاركها لأغراض إعلانية.

## ملفات تعريف الارتباط
- ملفات ضرورية لتسجيل الدخول والوصول إلى محتوى المشتركين
- تفضيلات المظهر واللغة والمدينة المختارة للطقس تُحفظ في متصفحك فقط
- قد تستخدم مؤسسة الدفع ملفات أمان خاصة بها أثناء الدفع

لا نستخدم ملفات تعريف ارتباط إعلانية أو للتتبع عبر المواقع.

## الأمان
الاتصال مشفّر (HTTPS)، وكلمات المرور محفوظة بشكل غير قابل للاسترجاع، ولا نحتفظ ببيانات البطاقات.`,
  },
  terms: {
    tr: `Siteyi kullanarak aşağıdaki koşulları kabul etmiş sayılırsınız.

## İçerik ve telif hakları
Sitedeki yazı, haber, rapor, fotoğraf ve grafiklerin hakları aksi belirtilmedikçe yayıncıya aittir. Kaynak gösterilerek ve bağlantı verilerek kısa alıntı yapılabilir; içeriğin tamamı izin alınmadan çoğaltılamaz, başka sitelerde yayımlanamaz. Abonelere özel içerik ve rapor PDF'leri yalnız kişisel kullanım içindir, paylaşılamaz.

## Yorum kuralları
- Hakaret, tehdit, nefret söylemi ve ayrımcılık içeren yorumlar yayımlanmaz.
- Kişilik haklarını ihlal eden, suç teşkil eden ya da doğrulanmamış iddia içeren yorumlar kaldırılır.
- Reklam, spam ve konu dışı bağlantılar silinir.
- Yorumlar yayımlanmadan önce ya da sonra denetlenebilir; kurallara aykırı davranan hesapların yorum yetkisi kaldırılabilir.

Yorumların hukuki sorumluluğu yazarına aittir.

## Üyelik ve abonelik
Hesap bilgilerinizin doğru olmasından ve şifrenizin gizliliğinden siz sorumlusunuz. Abonelik, abonelik sayfasında belirtilen fiyat ve deneme süresiyle başlar; deneme süresi sonunda iptal edilmezse seçtiğiniz dönem için ücretlendirilir. Aboneliğinizi Hesabım sayfasından istediğiniz zaman iptal edebilirsiniz; erişiminiz ödenmiş dönemin sonuna kadar sürer.

## Sorumluluğun sınırı
Yayımlanan içerik bilgilendirme amaçlıdır; yatırım tavsiyesi değildir. Piyasa ve hava durumu verileri üçüncü taraf kaynaklardan alınır ve gecikmeli ya da hatalı olabilir. Dış bağlantıların içeriğinden sorumlu değiliz.

## Düzeltme ve cevap hakkı
Yayımlanan bir içerikte hata olduğunu düşünüyorsanız ya da cevap ve düzeltme hakkınızı kullanmak istiyorsanız İletişim sayfasından bize yazabilirsiniz.

## Uygulanacak hukuk
Bu koşullar Türk hukukuna tabidir.`,
    en: `By using this site you agree to the following terms.

## Content and copyright
Unless stated otherwise, all articles, news, reports, photos and graphics belong to the publisher. Short quotations are allowed with attribution and a link; reproducing full content without permission is not. Subscriber-only content and report PDFs are for personal use and may not be shared.

## Comment rules
- Insults, threats, hate speech and discrimination are not published.
- Comments that violate personal rights, constitute an offence or make unverified allegations are removed.
- Advertising, spam and off-topic links are deleted.
- Comments may be moderated before or after publication; accounts that break the rules may lose commenting rights.

Authors are legally responsible for their comments.

## Accounts and subscriptions
You are responsible for keeping your account details accurate and your password private. A subscription starts with the price and trial period shown on the subscription page; unless cancelled before the trial ends, you are charged for the chosen period. You can cancel at any time on the Account page; access continues until the end of the paid period.

## Limitation of liability
Content is published for information only and is not investment advice. Market and weather data come from third-party sources and may be delayed or inaccurate. We are not responsible for the content of external links.

## Corrections and right of reply
If you believe something we published is wrong, or wish to exercise a right of reply, write to us through the Contact page.

## Governing law
These terms are governed by the laws of the Republic of Türkiye.`,
    ar: `باستخدامك هذا الموقع فإنك توافق على الشروط التالية.

## المحتوى وحقوق النشر
جميع المقالات والتقارير والصور ملك للناشر ما لم يُذكر خلاف ذلك. يُسمح بالاقتباس القصير مع ذكر المصدر والرابط، ويُمنع النسخ الكامل دون إذن. محتوى المشتركين للاستخدام الشخصي فقط.

## قواعد التعليق
- لا تُنشر التعليقات المسيئة أو المهددة أو التي تحض على الكراهية.
- تُحذف الإعلانات والرسائل المزعجة والروابط الخارجة عن الموضوع.
- يتحمل كاتب التعليق مسؤوليته القانونية.

## الاشتراك
يبدأ الاشتراك بالسعر وفترة التجربة المبينة في صفحة الاشتراك، ويمكنك إلغاؤه في أي وقت من صفحة حسابي.

## حدود المسؤولية
المحتوى لأغراض إعلامية وليس نصيحة استثمارية. بيانات الأسواق والطقس من مصادر خارجية وقد تتأخر.

## القانون الواجب التطبيق
تخضع هذه الشروط لقوانين الجمهورية التركية.`,
  },
};
