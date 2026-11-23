import { BrowserWindow as e, app as t, ipcMain as n, screen as r } from "electron";
import i from "node:path";
import a from "node:fs";
import { fileURLToPath as o } from "node:url";
// src/core/liturgy/configs/annual.ts
var s = {
	magdan_w_ekraman: "مجدا و اكراما",
	aliloia_fay_be: "الليلويا فاي بي",
	kean_evran: "رشومات الحمل",
	esbatir_agious: [{
		file: "اسباتير اجيوس",
		label: "اسباتير اجيوس"
	}, {
		file: "اسباتير الكبيرة",
		label: "اسباتير الكبيرة"
	}],
	Salat_AlShoakr: "صلاة الشكر - حضور الاسقف",
	sotis_amin: "سوتيس امين",
	ne_saviv: "ني صافيف",
	naiv_santy: "نيف سنتي",
	tahlil_alkhodam: "تحليل الخدام",
	te_shory: "تي شوري",
	hetaniat: [{
		file: "الهيتنيات",
		label: "الهيتنيات"
	}, {
		file: "الهيتنيات مجمعة",
		label: "الهيتنيات مجمعة"
	}],
	be_ehmot_ghar: "بي اهموت غار الصغير",
	pauline: { type: "lectionary" },
	catholic: { type: "lectionary" },
	marad_praxis: "اري باميفي",
	praxis: { type: "lectionary" },
	synaxarium: { type: "lectionary" },
	mi_ghalo: "لحن ميغالو",
	mohaier_abenshoais: "محير ابنشويس",
	agyous: "اجيوس",
	oshait_al_angeal: "اوشية الانجيل",
	maro_etshasf: "مارo اتشاسف",
	liturgy_psalm: { type: "lectionary" },
	liturgy_gospel: { type: "lectionary" },
	marad_alangel: "مرد إنجيل أحاد وسبوت الصوم الكبير",
	thalath_awashy_kobar: "الثلاث أواشي الكبار",
	osheait_alsalam: "اوشية السلام",
	osheait_alabaa: "اوشية الاباء",
	osheait_alagtmaat: "اوشية الاجتماعات",
	an_sofia: "ان صوفيا",
	kanon_al_eman: "قانون الايمان",
	into_alsoalh: "الثلاث أواشي الكبار",
	salat_alsoalh: [
		{
			file: "يا الله العظيم الابدي",
			label: "صلاة الصلح باسيلي"
		},
		{
			file: "عال فوق كل قوة",
			label: "صلاة الصلح اخري"
		},
		{
			file: "ايها الكائن",
			label: "صلاة صلح للابن(القداس الغريغوري)"
		},
		{
			file: "ايها المسيح الهنا",
			label: "صلاة صلح للابن للبطريرك ساويرس"
		},
		{
			file: "يا رئيس الحياة وملك الدهور",
			label: "صلاة صلح للاب للبطريرك ساويرس"
		},
		{
			file: "يا إله المحبة",
			label: "صلاة صلح ليوحنا المثلث الطوبي"
		}
	],
	esbasmos_adam: "اسبسمس ادام للصوم الكبير",
	khatemat_alsoalh: "قبلو بعضكم بعضا",
	falnaqif_hasanan: "فلنقف حسنا",
	be_shafaat_waledat_alelaah: "بشفاعات والدة الإله ",
	mostahiq_w_adeel: [
		{
			file: "مستحق و عادل",
			label: "باسيلي"
		},
		{
			file: "محبة الله الآب",
			label: "غريغوري"
		},
		{
			file: "مستحق و عادل - كيرلسي",
			label: "كيرلسي"
		}
	],
	alaazy_yakif_amamh: [
		{
			file: "الذي يقف أمامه الملائكة",
			label: "باسيلي"
		},
		{
			file: "أيها الكائن السيد الرب",
			label: "غريغوري"
		},
		{
			file: "أنت الذي يقوم أمامك",
			label: "كيرلسي"
		}
	],
	alsharobeam_yasgedon_lak: "الشاروبيم يسجدون لك",
	asbasmos_wates: [{
		file: "اسبسمس واطس الصوم الكبير",
		label: "اسبسمس واطس"
	}, {
		file: "اسبسمس واطس ثانى للصوم الكبير",
		label: "اسبسمس واطس ثاني"
	}],
	agioas_agioas: [
		{
			file: "اجيوس اجيوس اجيوس",
			label: "باسيلي"
		},
		{
			file: "اجيوس اجيوس اجيوس - غريغوري",
			label: "غريغوري"
		},
		{
			file: "اجيوس اجيوس اجيوس - كيرلسي",
			label: "كيرلسي"
		}
	],
	tagasad_w_tanas: [{
		file: "تجسد و تأنس",
		label: "باسيلي"
	}, {
		file: "أتيت إلى الذبح مثل حمل",
		label: "غريغوري"
	}],
	alrshomat: [{
		file: "الرشومات",
		label: "باسيلي"
	}, {
		file: "الرشومات-غريغوري",
		label: "غريغوري"
	}],
	amen_amen_amen: "امين امين امين",
	ffima_nahno_aidan: [{
		file: "ففيما نحن أيضا نصنع",
		label: "باسيلي"
	}, {
		file: "فإذا يا سيدنا",
		label: "غريغوري"
	}],
	altalba_alawla: [{
		file: "نعم نسألك أيها المسيح",
		label: "الطلبة الاولي"
	}, {
		file: "لكي يكونا لنا",
		label: "كيرلسي"
	}],
	agelna_mostahkeen_kolna: "اجعلنا مستحقين كلنا",
	erhamna_thoma_erhamna: "ارحمنا ثم اررحمنا",
	althlath_awashy_alsoghar: [{
		file: "اوشية اهوية السماء",
		label: "اهوية السماء"
	}, {
		file: "الاواشي الصغار",
		label: "الثلاث اواشي معا"
	}],
	aseadha_k_meqdriha: "أصعدها كمقدارها كنعمتك",
	el_magmaa: [{
		file: "المجمع الباسيلي",
		label: "باسيلي"
	}, {
		file: "المجمع الغريغوري",
		label: "غريغوري"
	}],
	marad_alqareouan: "مرد القارئون",
	traheam: "التراحيم",
	barakathom_al_mpkadasa: "مرد بركاتهم المقدسة",
	intro_qisma: [{
		file: "مقدمة القسمة باسيلي",
		label: "باسيلي"
	}],
	el_qisma: [{
		file: "قسمة للآب في الصوم الكبير المقدس",
		label: "قسمة للآب في الصوم الكبير المقدس"
	}, {
		file: "قسمة للإبن في أيام صوم الأربعين المقدس",
		label: "قسمة للإبن في أيام صوم الأربعين المقدس"
	}],
	salat_khodoaa_llab: "صلاة خضوع للاب",
	alqodsat_llqediseen: "القدسات للقديسين",
	alaatraaf: "الاعتراف"
}, c = {
	magdan_w_ekraman: "مجدا و اكراما",
	aliloia_fay_be: "الليلويا فاي بي",
	kean_evran: "رشومات الحمل",
	esbatir_agious: [{
		file: "اسباتير اجيوس",
		label: "اسباتير اجيوس"
	}, {
		file: "اسباتير الكبيرة",
		label: "اسباتير الكبيرة"
	}],
	Salat_AlShoakr: "صلاة الشكر - حضور الاسقف",
	sotis_amin: "سوتيس امين",
	ne_saviv: "ني صافيف",
	tahlil_alkhodam: "تحليل الخدام",
	te_shory: "تي شوري",
	hetaniat: [{
		file: "الهيتنيات",
		label: "الهيتنيات"
	}, {
		file: "الهيتنيات مجمعة",
		label: "الهيتنيات مجمعة"
	}],
	be_ehmot_ghar: "بي اهموت غار الصغير",
	pauline: { type: "lectionary" },
	catholic: { type: "lectionary" },
	marad_praxis: "شيري تيف انسطاسيس",
	praxis: { type: "lectionary" },
	katany_khoros: "كاطاني خوروس",
	oanem_nay: "اونيم ناي",
	yakol_alsefof: "يا كل الصفوف",
	ekhristos_alfabira: "اخرسيتوس الكبيرة",
	ekhristos_alsaghira: "اخرسيتوس الصغيرة",
	toan_sina: "طون سينا",
	toalisos: "طوليثوس",
	tain_anastasin: "تين اناسطاسين",
	bikhristos_aftonf: "بخريستوس افطونف",
	mohaier_batshoais: "محير باتشويس",
	agyous: "اجيوس",
	oshait_al_angeal: "اوشية الانجيل",
	maro_etshasf: "مارو اتشاسف",
	marad_almazmor: "مرد المزمور",
	liturgy_psalm: { type: "lectionary" },
	liturgy_gospel: { type: "lectionary" },
	marad_alangel: "مرد انجيل الخماسين",
	thalath_awashy_kobar: "الثلاث أواشي الكبار",
	osheait_alsalam: "اوشية السلام",
	osheait_alabaa: "اوشية الاباء",
	osheait_alagtmaat: "اوشية الاجتماعات",
	an_sofia: "ان صوفيا",
	kanon_al_eman: "قانون الايمان",
	into_alsoalh: "الثلاث أواشي الكبار",
	salat_alsoalh: [
		{
			file: "يا الله العظيم الابدي",
			label: "صلاة الصلح باسيلي"
		},
		{
			file: "عال فوق كل قوة",
			label: "صلاة الصلح اخري"
		},
		{
			file: "ايها الكائن",
			label: "صلاة صلح للابن(القداس الغريغوري)"
		},
		{
			file: "ايها المسيح الهنا",
			label: "صلاة صلح للابن للبطريرك ساويرس"
		},
		{
			file: "يا رئيس الحياة وملك الدهور",
			label: "صلاة صلح للاب للبطريرك ساويرس"
		},
		{
			file: "يا إله المحبة",
			label: "صلاة صلح ليوحنا المثلث الطوبي"
		}
	],
	esbasmos_adam: [
		{
			file: "بخريستوس بينوتي",
			label: "اسبسمس ادام"
		},
		{
			file: "مارين هوس",
			label: "اسبسمس ادام الثاني"
		},
		{
			file: "ابينشويس ايسوس",
			label: "اسبسمس ادام الثالث"
		}
	],
	khatemat_alsoalh: "قبلو بعضكم بعضا",
	falnaqif_hasanan: "فلنقف حسنا",
	be_shafaat_waledat_alelaah: "بشفاعات والدة الإله ",
	mostahiq_w_adeel: [
		{
			file: "مستحق و عادل",
			label: "باسيلي"
		},
		{
			file: "محبة الله الآب",
			label: "غريغوري"
		},
		{
			file: "مستحق و عادل - كيرلسي",
			label: "كيرلسي"
		}
	],
	alaazy_yakif_amamh: [
		{
			file: "الذي يقف أمامه الملائكة",
			label: "باسيلي"
		},
		{
			file: "أيها الكائن السيد الرب",
			label: "غريغوري"
		},
		{
			file: "أنت الذي يقوم أمامك",
			label: "كيرلسي"
		}
	],
	alsharobeam_yasgedon_lak: "الشاروبيم يسجدون لك",
	asbasmos_wates: "ليبون افكاف",
	agioas_agioas: [
		{
			file: "اجيوس اجيوس اجيوس",
			label: "باسيلي"
		},
		{
			file: "اجيوس اجيوس اجيوس - غريغوري",
			label: "غريغوري"
		},
		{
			file: "اجيوس اجيوس اجيوس - كيرلسي",
			label: "كيرلسي"
		}
	],
	tagasad_w_tanas: [{
		file: "تجسد و تأنس",
		label: "باسيلي"
	}, {
		file: "أتيت إلى الذبح مثل حمل",
		label: "غريغوري"
	}],
	alrshomat: [{
		file: "الرشومات",
		label: "باسيلي"
	}, {
		file: "الرشومات-غريغوري",
		label: "غريغوري"
	}],
	amen_amen_amen: "امين امين امين",
	ffima_nahno_aidan: [{
		file: "ففيما نحن أيضا نصنع",
		label: "باسيلي"
	}, {
		file: "فإذا يا سيدنا",
		label: "غريغوري"
	}],
	altalba_alawla: [{
		file: "نعم نسألك أيها المسيح",
		label: "الطلبة الاولي"
	}, {
		file: "لكي يكونا لنا",
		label: "كيرلسي"
	}],
	agelna_mostahkeen_kolna: "اجعلنا مستحقين كلنا",
	erhamna_thoma_erhamna: "ارحمنا ثم اررحمنا",
	althlath_awashy_alsoghar: [{
		file: "اوشية اهوية السماء",
		label: "اهوية السماء"
	}, {
		file: "الاواشي الصغار",
		label: "الثلاث اواشي معا"
	}],
	aseadha_k_meqdriha: "أصعدها كمقدارها كنعمتك",
	el_magmaa: [{
		file: "المجمع الباسيلي",
		label: "باسيلي"
	}, {
		file: "المجمع الغريغوري",
		label: "غريغوري"
	}],
	marad_alqareouan: "مرد القارئون",
	traheam: "التراحيم",
	barakathom_al_mpkadasa: "مرد بركاتهم المقدسة",
	intro_qisma: [{
		file: "مقدمة القسمة باسيلي",
		label: "باسيلي"
	}],
	el_qisma: [{
		file: "قسمة القيامة",
		label: "قسمة القيامة"
	}, {
		file: "قسمة الخماسين",
		label: "قسمة الخماسين"
	}],
	salat_khodoaa_llab: "صلاة خضوع للاب",
	alqodsat_llqediseen: "القدسات للقديسين",
	alaatraaf: "الاعتراف"
}, l = class e {
	static FASTING_DAYS = ["الأربعاء", "الجمعة"];
	static FASTING_SEASONS = [
		"apostles_fast",
		"nativity_fast",
		"jonah_fast",
		"great_lent"
	];
	getConfig(t, n) {
		let r;
		r = t === "pentecost" ? { ...c } : { ...s };
		let i = t === "great_lent" && n === "الأحد", a = e.FASTING_SEASONS.includes(t) && e.FASTING_DAYS.includes(n) && t !== "pentecost";
		return "aliloia_fay_be" in r && (i || a ? r.aliloia_fay_be = "الليلويا جي افمفئي" : e.FASTING_SEASONS.includes(t) && (r.aliloia_fay_be = "الليلويا إي إ")), r;
	}
}, u = class e {
	static MONTHS_AR = {
		1: "توت",
		2: "بابه",
		3: "هاتور",
		4: "كيهك",
		5: "طوبه",
		6: "أمشير",
		7: "برمهات",
		8: "برموده",
		9: "بشنس",
		10: "بؤونه",
		11: "إبؤيب",
		12: "مسرى",
		13: "نسئ"
	};
	static DAY_NUMBERS_AR = {
		1: "الأول",
		2: "الثاني",
		3: "الثالث",
		4: "الرابع",
		5: "الخامس",
		6: "السادس",
		7: "السابع",
		8: "الثامن",
		9: "التاسع",
		10: "العاشر",
		11: "الحادي عشر",
		12: "الثاني عشر",
		13: "الثالث عشر",
		14: "الرابع عشر",
		15: "الخامس عشر",
		16: "السادس عشر",
		17: "السابع عشر",
		18: "الثامن عشر",
		19: "التاسع عشر",
		20: "العشرون",
		21: "الحادي والعشرون",
		22: "الثاني والعشرون",
		23: "الثالث والعشرون",
		24: "الرابع والعشرون",
		25: "الخامس والعشرون",
		26: "السادس والعشرون",
		27: "السابع والعشرون",
		28: "الثامن والعشرون",
		29: "التاسع والعشرون",
		30: "الثلاثون",
		31: "الحادي والثلاثون"
	};
	static MONTHS_EN = {
		1: "Tout",
		2: "Baba",
		3: "Hatur",
		4: "Kiahk",
		5: "Toba",
		6: "Amshir",
		7: "Baramhat",
		8: "Baramouda",
		9: "Bashans",
		10: "Baouna",
		11: "Abib",
		12: "Misra",
		13: "Nasi"
	};
	format(e, t = "day_month") {
		let n = this.parseDate(e);
		if (!n) return String(e);
		let { day: r, month: i, year: a } = n, o = this.getMonthName(i);
		return t === "verbal" ? this.formatVerbal(r, o) : t === "full" && a !== void 0 ? `${r} ${o} ${a}` : `${r} ${o}`;
	}
	formatVerbal(e, t) {
		return `اليوم ${this.getDayWord(e)} من شهر ${t}`;
	}
	getDayWord(t) {
		return e.DAY_NUMBERS_AR[t] ?? String(t);
	}
	getMonthName(t) {
		return e.MONTHS_AR[t] ?? String(t);
	}
	getMonthNameEn(t) {
		return e.MONTHS_EN[t] ?? String(t);
	}
	parseDate(t) {
		if (!t) return null;
		if (typeof t == "object" && t) {
			let e = t, n = Number(e.day ?? e[0] ?? 0), r = Number(e.month ?? e[1] ?? 0), i = e.year === void 0 ? void 0 : Number(e.year);
			return n > 0 && r > 0 ? i === void 0 ? {
				day: n,
				month: r
			} : {
				day: n,
				month: r,
				year: i
			} : null;
		}
		if (typeof t == "string") {
			let n = t.match(/^(\d+)\/(\d+)(?:\/(\d+))?$/);
			if (n) {
				let e = parseInt(n[1], 10), t = parseInt(n[2], 10), r = n[3] ? parseInt(n[3], 10) : void 0;
				if (e > 0 && t > 0) return r === void 0 ? {
					day: e,
					month: t
				} : {
					day: e,
					month: t,
					year: r
				};
			}
			for (let [n, r] of Object.entries(e.MONTHS_AR)) {
				let e = parseInt(n, 10), i = RegExp(`^(\\d+)\\s+${r}(?:\\s+(\\d+))?$`, "u"), a = t.match(i);
				if (a) {
					let t = parseInt(a[1], 10), n = a[2] ? parseInt(a[2], 10) : void 0;
					if (t > 0 && e > 0) return n === void 0 ? {
						day: t,
						month: e
					} : {
						day: t,
						month: e,
						year: n
					};
				}
			}
		}
		return null;
	}
	formatSearchLabel(e, t = "verbal") {
		let n = this.parseDate(e);
		if (!n) return String(e || "");
		let { day: r, month: i } = n, a = this.getMonthName(i);
		return t === "short" ? `${r} ${a}` : `اليوم ${this.getDayWord(r)} من شهر ${a}`;
	}
}, d = class {
	static buildLines(e) {
		let t = [], n = 0, r = e.speaker ?? null, i = e.text_ar ?? [], a = e.text_co ?? [], o = e.text_ar_co ?? [], s = Math.max(i.length, a.length, o.length);
		for (let e = 0; e < s; e++) {
			let s = i[e] ?? "", c = a[e] ?? "", l = o[e] ?? "";
			s && typeof s == "string" && s.trim() !== "" && t.push({
				id: n++,
				lang_type: "arabic",
				text: s,
				speaker: r
			}), l && typeof l == "string" && l.trim() !== "" && t.push({
				id: n++,
				lang_type: "coptic_arabized",
				text: l,
				speaker: r
			}), c && typeof c == "string" && c.trim() !== "" && t.push({
				id: n++,
				lang_type: "coptic",
				text: c,
				speaker: r
			});
		}
		return t;
	}
	static readingHasCoptic(e) {
		return e.some((e) => e.lang_type === "coptic_arabized");
	}
}, f = class {
	static normalize(e) {
		if (!e) return "";
		let t = e.replace(/[\u064B-\u065F\u0670\u0640]/g, "");
		return t = t.replace(/[إأٱآا]/g, "ا"), t = t.replace(/ؤ/g, "و"), t = t.replace(/ئ/g, "ي"), t = t.replace(/[ىي]/g, "ي"), t = t.replace(/ة/g, "ه"), t = t.replace(/\s+/g, " ").trim(), t;
	}
}, p = class {
	contentDir;
	bundledDir;
	liturgyConfigService = new l();
	copticDateService = new u();
	constructor() {
		let e = t.getPath("userData");
		this.contentDir = i.join(e, "content");
		let n = t.getAppPath(), r = [
			i.join(n, "resources", "content"),
			i.join(process.resourcesPath, "content"),
			i.join(n, "content"),
			i.join(__dirname, "../resources/content")
		], o = r[0];
		for (let e of r) if (a.existsSync(e)) {
			o = e;
			break;
		}
		this.bundledDir = o;
	}
	ensureContentSeeded() {
		a.existsSync(this.contentDir) || (a.mkdirSync(this.contentDir, { recursive: !0 }), a.existsSync(this.bundledDir) && this.copyRecursiveSync(this.bundledDir, this.contentDir));
	}
	copyRecursiveSync(e, t) {
		a.existsSync(t) || a.mkdirSync(t, { recursive: !0 });
		let n = a.readdirSync(e, { withFileTypes: !0 });
		for (let r of n) {
			let n = i.join(e, r.name), o = i.join(t, r.name);
			r.isDirectory() ? this.copyRecursiveSync(n, o) : a.copyFileSync(n, o);
		}
	}
	getFilePath(e, t) {
		return i.join(this.contentDir, e, t);
	}
	listFiles() {
		this.ensureContentSeeded();
		let e = [
			"liturgy",
			"readings",
			"lectionary",
			"lyrics",
			"hymns"
		], t = {};
		for (let n of e) {
			let e = i.join(this.contentDir, n);
			t[n] = a.existsSync(e) ? a.readdirSync(e).filter((e) => e.endsWith(".json")).sort() : [];
		}
		return t;
	}
	readFile(e, t) {
		this.ensureContentSeeded();
		let n = this.getFilePath(e, t);
		if (!a.existsSync(n)) throw Error(`File not found: ${e}/${t}`);
		let r = a.readFileSync(n, "utf-8");
		return JSON.parse(r);
	}
	createFile(e, t, n) {
		this.ensureContentSeeded();
		let r = t;
		r.endsWith(".json") || (r += ".json");
		let o = i.join(this.contentDir, e);
		a.existsSync(o) || a.mkdirSync(o, { recursive: !0 });
		let s = i.join(o, r);
		if (a.existsSync(s)) throw Error("A file with this name already exists.");
		return a.writeFileSync(s, JSON.stringify(n, null, 2), "utf-8"), !0;
	}
	saveFile(e, t, n) {
		this.ensureContentSeeded();
		let r = i.join(this.contentDir, e);
		a.existsSync(r) || a.mkdirSync(r, { recursive: !0 });
		let o = i.join(r, t);
		return a.writeFileSync(o, JSON.stringify(n, null, 2), "utf-8"), !0;
	}
	deleteFile(e, t) {
		this.ensureContentSeeded();
		let n = this.getFilePath(e, t);
		return a.existsSync(n) ? (a.unlinkSync(n), !0) : !1;
	}
	getLectionary(e, t) {
		this.ensureContentSeeded();
		let n = String(e).padStart(3, "0"), r = null;
		if (t === "holy_week") {
			let t = i.join(this.contentDir, "lectionary", "holy_week.json"), o = i.join(this.contentDir, "lectionary", "holy_week", `${n}.json`);
			if (a.existsSync(t)) try {
				let i = JSON.parse(a.readFileSync(t, "utf-8"));
				i[e] ? r = i[e] : i[n] && (r = i[n]);
			} catch {}
			else if (a.existsSync(o)) try {
				r = JSON.parse(a.readFileSync(o, "utf-8"));
			} catch {}
		}
		if (!r) {
			let e = i.join(this.contentDir, "lectionary", `${n}.json`);
			if (a.existsSync(e)) try {
				r = JSON.parse(a.readFileSync(e, "utf-8"));
			} catch {}
		}
		if (!r) {
			let e = i.join(this.contentDir, "lectionary", "synaxarium", `${n}.json`);
			a.existsSync(e) && (r = {
				Day: "",
				style: 1
			});
		}
		if (!r) return null;
		if (delete r.synaxarium, t !== "pentecost" && t !== "holy_week") {
			let e = i.join(this.contentDir, "lectionary", "synaxarium", `${n}.json`);
			if (a.existsSync(e)) try {
				let t = JSON.parse(a.readFileSync(e, "utf-8"));
				if (t) {
					let e = (t.content ?? "").split("\n").map((e) => e.trim()).filter((e) => e.length > 0), n = t.coptic_date ?? "", i = this.copticDateService.formatSearchLabel(n, "verbal");
					r.synaxarium = [{
						title_ar: "السنكسار",
						intonation: i,
						conclusion: null,
						text_ar: e,
						text_co: [],
						text_ar_co: []
					}];
				}
			} catch {}
		}
		return r;
	}
	getLectionarySections(e, t, n) {
		let r = typeof n.season == "string" ? n.season : void 0, i = this.getLectionary(e, r);
		if (!i) return [];
		let a = [];
		for (let e of t) {
			let t = i[e];
			if (Array.isArray(t)) for (let n of t) {
				let t = [{
					speaker: "",
					text_ar: n.text_ar ?? [],
					text_ar_co: n.text_ar_co ?? [],
					text_co: n.text_co ?? []
				}];
				a.push({
					title: n.title_ar ?? e,
					style: i.style ?? 1,
					has_alternatives: !1,
					intonation: n.intonation ?? null,
					conclusion: n.conclusion ?? null,
					content: t
				});
			}
		}
		return a;
	}
	getLiturgy(e) {
		this.ensureContentSeeded();
		let t = e.dayKey, n = e.dayName, r = e.season, o = this.liturgyConfigService.getConfig(r, n), s = { ...e };
		delete s.dayKey, delete s.dayName, delete s.season;
		let c = {}, l = 1;
		for (let [e, n] of Object.entries(o)) if (typeof n == "object" && n && !Array.isArray(n) && n.type === "lectionary") {
			let n = this.getLectionarySections(t, [e], s);
			for (let t of n) {
				let n = `${l}_${e}`;
				c[n] = t, l++;
			}
		} else if (Array.isArray(n)) {
			let t = [], r = "", o = 1;
			for (let e of n) {
				let n = e.file, c = e.label, l = i.join(this.contentDir, "liturgy", `${n}.json`);
				if (a.existsSync(l)) try {
					let e = JSON.parse(a.readFileSync(l, "utf-8"));
					if (e) {
						let n = this.replaceVariables(e.content ?? [], s), i = {
							label: c,
							title: e.title ?? "",
							style: e.style ?? 1,
							content: n ?? []
						};
						t.push(i), r || (r = i.title, o = i.style);
					}
				} catch {}
			}
			if (t.length > 0) {
				let n = `${l}_${e}`;
				c[n] = {
					title: r,
					style: o,
					has_alternatives: !0,
					active_index: 0,
					alternatives: t
				}, l++;
			}
		} else if (typeof n == "string") {
			let t = n, r = i.join(this.contentDir, "liturgy", `${t}.json`);
			if (a.existsSync(r)) try {
				let t = JSON.parse(a.readFileSync(r, "utf-8"));
				if (t) {
					let n = this.replaceVariables(t.content ?? [], s), r = t.code ?? e, i = `${l}_${r}`;
					c[i] = {
						title: t.title ?? "",
						style: t.style ?? 1,
						has_alternatives: !1,
						content: n ?? []
					}, l++;
				}
			} catch {}
		}
		return Object.keys(c).length > 0 ? c : null;
	}
	replaceVariables(e, t) {
		if (Array.isArray(e)) return e.map((e) => this.replaceVariables(e, t));
		if (typeof e == "object" && e) {
			let n = {};
			for (let [r, i] of Object.entries(e)) n[r] = this.replaceVariables(i, t);
			return n;
		}
		if (typeof e == "string") {
			let n = e;
			for (let [e, r] of Object.entries(t)) r != null && typeof r != "object" && (n = n.replaceAll(`$${e}`, String(r)));
			return n;
		}
		return e;
	}
	search(e, t = "all", n = 60) {
		this.ensureContentSeeded();
		let r = f.normalize(e);
		if (!r) return [];
		let i = [];
		return (t === "all" || t === "liturgy") && (this.searchLiturgy(r, i, n), i.length >= n) || (t === "all" || t === "lectionary") && (this.searchLectionary(r, i, n), i.length >= n) || (t === "all" || t === "synaxarium") && (this.searchSynaxarium(r, i, n), i.length), i;
	}
	searchLiturgy(e, t, n) {
		let r = i.join(this.contentDir, "liturgy");
		if (!a.existsSync(r)) return;
		let o = a.readdirSync(r).filter((e) => e.endsWith(".json"));
		for (let s of o) {
			if (t.length >= n) return;
			try {
				let o = a.readFileSync(i.join(r, s), "utf-8"), c = JSON.parse(o);
				if (!c || !Array.isArray(c.content)) continue;
				let l = c.title || s, u = c.code || i.basename(s, ".json"), f = i.basename(s, ".json");
				c.content.forEach((r, i) => {
					if (t.length >= n) return;
					let a = d.buildLines(r);
					if (a.length === 0 || !this.linesMatch(a, e)) return;
					let o = d.readingHasCoptic(a);
					t.push({
						source: "liturgy",
						file: s,
						label: `قداس — ${l}`,
						slide: {
							id: `global-liturgy-${u}-part-${i + 1}`,
							day_key: f,
							section_code: u,
							section_name: l,
							title: l,
							intonation: null,
							conclusion: null,
							lines: a,
							has_coptic: o
						}
					});
				});
			} catch {}
		}
	}
	searchLectionary(e, t, n) {
		let r = i.join(this.contentDir, "lectionary");
		if (!a.existsSync(r)) return;
		let o = a.readdirSync(r).filter((e) => e.endsWith(".json"));
		for (let s of o) {
			if (t.length >= n) return;
			try {
				let o = a.readFileSync(i.join(r, s), "utf-8"), c = JSON.parse(o);
				if (!c) continue;
				let l = c.Day ?? "", u = i.basename(s, ".json");
				for (let [r, i] of Object.entries(c)) if (r !== "Day" && r !== "style" && Array.isArray(i)) for (let a = 0; a < i.length; a++) {
					if (t.length >= n) return;
					let o = i[a], c = d.buildLines(o);
					if (c.length === 0 || !this.linesMatch(c, e)) continue;
					let f = o.title_ar ?? r, p = d.readingHasCoptic(c);
					t.push({
						source: "lectionary",
						file: s,
						label: `قطمارس — ${l} — ${f}`,
						slide: {
							id: `lectionary-${u}-${r}-${a + 1}`,
							day_key: u,
							section_code: r,
							section_name: r,
							title: f,
							intonation: o.intonation ?? null,
							conclusion: o.conclusion ?? null,
							lines: c,
							has_coptic: p
						}
					});
				}
			} catch {}
		}
	}
	searchSynaxarium(e, t, n) {
		let r = i.join(this.contentDir, "lectionary", "synaxarium");
		if (!a.existsSync(r)) return;
		let o = a.readdirSync(r).filter((e) => e.endsWith(".json"));
		for (let s of o) {
			if (t.length >= n) return;
			try {
				let n = a.readFileSync(i.join(r, s), "utf-8"), o = JSON.parse(n);
				if (!o || !o.content) continue;
				let c = o.content;
				if (!f.normalize(c).includes(e)) continue;
				let l = i.basename(s, ".json"), u = o.coptic_date ?? "", d = this.copticDateService.formatSearchLabel(u, "verbal"), p = c.split("\n").map((e) => e.trim()).filter((e) => e.length > 0), m = (p[0] ?? "").replace(/^[\d\s.\-–—]+/, "").replace(/^السنكسار[\s\-–—]*/, "").trim(), h = p.map((e, t) => ({
					id: t,
					lang_type: "arabic",
					text: e,
					speaker: null
				}));
				t.push({
					source: "synaxarium",
					file: s,
					label: `السنكسار — ${d}${m ? " — " + m : ""}`,
					slide: {
						id: `synaxarium-${l}`,
						day_key: l,
						section_code: "synaxarium",
						section_name: "السنكسار",
						title: "السنكسار",
						intonation: d,
						conclusion: null,
						lines: h,
						has_coptic: !1
					}
				});
			} catch {}
		}
	}
	linesMatch(e, t) {
		return e.some((e) => f.normalize(e.text).includes(t));
	}
}, m = o(import.meta.url), h = i.dirname(m);
process.env.APP_ROOT = i.join(h, "..");
var g = process.env.VITE_DEV_SERVER_URL, _ = i.join(process.env.APP_ROOT, "dist-electron"), v = i.join(process.env.APP_ROOT, "dist");
process.env.VITE_PUBLIC = g ? i.join(process.env.APP_ROOT, "public") : v;
var y = null, b = null, x = null, S = new p();
function C() {
	y = new e({
		width: 1280,
		height: 800,
		minWidth: 960,
		minHeight: 600,
		title: "هوس إيروف",
		icon: i.join(process.env.VITE_PUBLIC || i.join(h, "../public"), "icon.png"),
		webPreferences: {
			preload: i.join(h, "preload.mjs"),
			contextIsolation: !0,
			nodeIntegration: !1,
			sandbox: !1
		}
	}), g ? y.loadURL(g) : y.loadFile(i.join(v, "index.html")), y.on("closed", () => {
		y = null, b &&= (b.close(), null), x &&= (x.close(), null);
	});
}
function w(t, n = !1) {
	let a = r.getAllDisplays().find((e) => e.bounds.x !== 0 || e.bounds.y !== 0), o = a ? a.bounds : {
		x: 100,
		y: 100,
		width: 1024,
		height: 768
	}, s = new e({
		x: o.x,
		y: o.y,
		width: o.width,
		height: o.height,
		fullscreen: !!a,
		frame: !a,
		title: n ? "Chroma Display — Hos Erof" : "Mirror Display — Hos Erof",
		backgroundColor: n ? "#00b140" : "#F5E6C8",
		webPreferences: {
			preload: i.join(h, "preload.mjs"),
			contextIsolation: !0,
			nodeIntegration: !1
		}
	});
	return g ? s.loadURL(`${g}#${t}`) : s.loadFile(i.join(v, "index.html"), { hash: t }), s;
}
t.whenReady().then(() => {
	S.ensureContentSeeded(), n.handle("content:listFiles", () => S.listFiles()), n.handle("content:readFile", (e, t, n) => S.readFile(t, n)), n.handle("content:createFile", (e, t, n, r) => S.createFile(t, n, r)), n.handle("content:saveFile", (e, t, n, r) => S.saveFile(t, n, r)), n.handle("content:deleteFile", (e, t, n) => S.deleteFile(t, n)), n.handle("content:getLectionary", (e, t, n) => S.getLectionary(t, n)), n.handle("content:getLiturgy", (e, t) => S.getLiturgy(t)), n.handle("content:search", (e, t, n) => S.search(t, n)), n.handle("window:openMirror", () => {
		b && !b.isDestroyed() ? b.focus() : (b = w("/presentation/mirror", !1), b.on("closed", () => {
			b = null;
		}));
	}), n.handle("window:openChroma", () => {
		x && !x.isDestroyed() ? x.focus() : (x = w("/presentation/croma", !0), x.on("closed", () => {
			x = null;
		}));
	}), n.handle("window:setFullscreen", (e, t) => {
		y && !y.isDestroyed() && y.setFullScreen(t);
	}), n.handle("app:getVersion", () => {
		try {
			let e = process.env.APP_ROOT || process.cwd(), n = i.join(e, "version.json");
			if (a.existsSync(n)) return JSON.parse(a.readFileSync(n, "utf-8")).version || t.getVersion();
		} catch {}
		return t.getVersion();
	}), n.handle("app:getPath", (e, n) => t.getPath(n)), C(), t.on("activate", () => {
		e.getAllWindows().length === 0 && C();
	});
}), t.on("window-all-closed", () => {
	process.platform !== "darwin" && t.quit();
});
export { _ as MAIN_DIST, v as RENDERER_DIST, g as VITE_DEV_SERVER_URL };
