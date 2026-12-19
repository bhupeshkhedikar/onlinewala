import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import "./DocumentsGuide.css";

const services = [
{id:"caste",name:"जात प्रमाणपत्र",subtitle:"कास्ट सर्टिफिकेट",cat:"cert",icon:"📜",aliases:"caste certificate cast jati jat pramanpatra जात दाखला कास्ट सर्टिफिकेट",docs:["३ वर्षांचा उत्पन्न दाखला (केंद्रीय प्रमाणपत्र असल्यास)","आधार कार्ड (मुलगा व वडील)","टी. सी. (मुलगा व वडील)","आजोबांची टी. सी. / कोतवाल बुक नक्कल (१९६७ पूर्वीची)","रेशन कार्ड","म. न. पा. रहिवासी दाखला / नगरसेवक दाखला","स्वयंघोषणापत्र व वडिलांचा फोटो"]},
{id:"domicile",name:"डोमेसाईल",subtitle:"अधिवास प्रमाणपत्र",cat:"cert",icon:"🏠",aliases:"domicile residence domesile डोमेसाइल अधिवास रहिवासी रहिवास",docs:["आधार कार्ड (मुलगा व वडील)","मुलाची टी. सी. / जन्म प्रमाणपत्र","रेशन कार्ड","म. न. पा. रहिवासी दाखला / नगरसेवक दाखला","स्वयंघोषणापत्र व वडिलांचा फोटो"]},
{id:"income",name:"उत्पन्न दाखला",subtitle:"Income Certificate",cat:"cert",icon:"📄",aliases:"income certificate utpann utpan utpanna dakhala उत्पन्न प्रमाणपत्र",docs:["आधार कार्ड (वडील)","तलाठी अहवाल / 16A / ITR (१ किंवा ३ वर्षे)","स्वयंघोषणापत्र व वडिलांचा फोटो"]},
{id:"ncl",name:"नॉन क्रिमीलेयर",subtitle:"Non-Creamy Layer",cat:"cert",icon:"📑",aliases:"non creamy layer ncl नॉन क्रीमी लेयर नॉन क्रीमीलेयर",docs:["३ वर्षांचा उत्पन्न दाखला","आधार कार्ड (मुलगा व वडील)","टी. सी. (मुलगा व वडील)","मुलाचे जात प्रमाणपत्र","रेशन कार्ड","म. न. पा. रहिवासी दाखला / नगरसेवक दाखला","स्वयंघोषणापत्र व वडिलांचा फोटो"]},
{id:"pan",name:"पॅन कार्ड",subtitle:"नवीन व दुरुस्ती",cat:"id",icon:"💳",aliases:"pan card pancard पॅन पॅनकार्ड पैन पन correction new",groups:[{title:"नवीन पॅन कार्ड",docs:["आधार कार्ड","२ फोटो"]},{title:"पॅन कार्डमध्ये बदल",docs:["आधार कार्ड","जुने पॅन कार्ड","३ फोटो"]},{title:"आधार अपडेट नसल्यास",docs:["१० वी किंवा १२ वीची टी. सी. अथवा बोर्ड सर्टिफिकेट"]}]},
{id:"liquor",name:"मद्य परवाना",subtitle:"Liquor Permit",cat:"other",icon:"📋",aliases:"liquor permit madya daru दारू परवाना",docs:["आधार कार्ड","पॅन कार्ड","फोटो आणि सही"]},
{id:"fastag",name:"फास्टॅग",subtitle:"FASTag",cat:"travel",icon:"🚘",aliases:"fastag fast tag फास्टॅग फास्टेग फास्टँग",docs:["आधार कार्ड","पॅन कार्ड","गाडीची RC (ओरिजिनल)","मोबाईल फोन"]},
{id:"st",name:"एस. टी. स्मार्ट कार्ड",subtitle:"अर्धे तिकीट व पास",cat:"travel",icon:"🚌",aliases:"st smart card bus pass half ticket एस टी बस एसटी पास अर्ध तिकीट",docs:["आधार कार्ड","मतदान कार्ड अथवा ड्रायव्हिंग लायसन्स","मोबाईल फोन"],note:"माहितीपत्रकानुसार एस. टी. बस हाफ तिकीट स्मार्ट कार्ड व पास बनवून व रिचार्ज करून मिळतील."},
{id:"shop",name:"शॉप ॲक्ट",subtitle:"Shop Act",cat:"business",icon:"🏪",aliases:"shop act shopact gumasta दुकान शॉप एक्ट शॉप अ‍ॅक्ट गुमास्ता",docs:["आधार कार्ड","पॅन कार्ड","फोटो आणि सही","दुकानाचा फोटो"]},
{id:"ayushman",name:"आयुष्मान भारत",subtitle:"Ayushman Bharat",cat:"id",icon:"🏥",aliases:"ayushman bharat health card pmjay आयुष्यमान आरोग्य",docs:["आधार कार्ड","रेशन कार्ड","प्रधानमंत्री पत्र"]},
{id:"voter",name:"मतदान कार्ड",subtitle:"Voter ID",cat:"id",icon:"🗳️",aliases:"voter id epic election मतदार ओळखपत्र मतदान",docs:["आधार कार्ड","पॅन कार्ड","फोटो आणि सही","बँक पासबुक","इलेक्ट्रिक बिल"]},
{id:"udid",name:"UDID कार्ड",subtitle:"दिव्यांग व्यक्तींसाठी",cat:"id",icon:"♿",aliases:"udid disability divyang अपंग दिव्यांग",docs:["आधार कार्ड","अपंग प्रमाणपत्र","फोटो आणि सही"]},
{id:"gazette",name:"राजपत्र",subtitle:"Gazette",cat:"cert",icon:"📰",aliases:"gazette rajpatra name change नाव बदल राजपत्र",docs:["आधार कार्ड","इलेक्ट्रिक बिल","TC (टी. सी.)","फोटो आणि सही","प्रतिज्ञापत्र (Affidavit)"]},
{id:"character",name:"चारित्र्य प्रमाणपत्र",subtitle:"Character Certificate",cat:"cert",icon:"🛡️",aliases:"character certificate police verification चारित्र प्रमाणपत्र चारित्र्य",docs:["आधार कार्ड व पॅन कार्ड","फोटो आणि सही","इलेक्ट्रिक बिल किंवा रेशन कार्ड","१० वीची टी. सी. किंवा बोर्ड सर्टिफिकेट"]},
{id:"electric",name:"नवीन वीज मीटर",subtitle:"Electricity Meter",cat:"other",icon:"⚡",aliases:"electricity meter light bill new connection mseb mahavitaran वीज मीटर लाईट महावितरण",docs:["आधार कार्ड व पॅन कार्ड","७/१२ / रेशन कार्ड / म. न. पा. कर पावती / सेल पर्चेस डीड","जवळच्या वीज मीटरचा ग्राहक क्रमांक"]},
{id:"sound",name:"साउंड परमिशन",subtitle:"Sound Permission",cat:"other",icon:"🔊",aliases:"sound permission loudspeaker dj साऊंड परमीशन साउंड",docs:["आधार कार्ड","पॅन कार्ड","फोटो आणि सही"]},
{id:"finance",name:"KYC व बँकिंग सेवा",subtitle:"Paytm, Airtel, अटल पेन्शन व इतर",cat:"business",icon:"🏦",aliases:"paytm airtel kyc atal pension saving account savings hospital cash अटल पेन्शन योजना सेविंग अकाउंट हॉस्पिटल कॅश",docs:["आधार कार्ड","पॅन कार्ड"],note:"Paytm / Airtel KYC / अटल पेन्शन योजना / सेविंग अकाउंट / हॉस्पिटल कॅश यांसाठी माहितीपत्रकातील यादी."},
{id:"udyog",name:"उद्योग आधार",subtitle:"Udyog Aadhaar",cat:"business",icon:"🏭",aliases:"udyog aadhaar udyam msme उद्यम उद्योग आधार",docs:["आधार कार्ड","पॅन कार्ड","बँक पासबुक"]}
];
const categories = {all:"सर्व",cert:"प्रमाणपत्रे",id:"ओळखपत्रे",travel:"वाहतूक",business:"व्यवसाय व बँकिंग",other:"इतर सेवा"};

const normalize = (value) => String(value)
  .toLowerCase()
  .normalize("NFC")
  .replace(/[\u200c\u200d]/g, "")
  .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
  .trim();

const documentsFor = (service) =>
  service.groups ? service.groups.flatMap((group) => group.docs) : service.docs;

function getShareText(service) {
  const list = service.groups
    ? service.groups.map((group) =>
        group.title + "\n" + group.docs.map((doc) => "• " + doc).join("\n")
      ).join("\n\n")
    : service.docs.map((doc) => "• " + doc).join("\n");

  return (
    "📄 OnlineWalaa | " + service.name +
    "\n\nआवश्यक कागदपत्रे:\n" + list +
    (service.note ? "\n\n" + service.note : "") +
    "\n\nमूळ कागदपत्रे सोबत आणा. अर्जापूर्वी अद्ययावत यादी तपासा." +
    "\nhttps://onlinewalaa.com"
  );
}

function DocumentList({ docs }) {
  return (
    <ul className="owdg-document-list">
      {docs.map((doc, index) => (
        <li key={index}>
          <span className="owdg-doc-mark" aria-hidden="true">✓</span>
          <span>{doc}</span>
        </li>
      ))}
    </ul>
  );
}

export default function DocumentsGuide() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [selected, setSelected] = useState(null);
  const [feedback, setFeedback] = useState("");
  const searchRef = useRef(null);
  const dialogRef = useRef(null);
  const closeRef = useRef(null);
  const lastFocus = useRef(null);
  const searchId = useId();
  const titleId = useId();

  const filteredServices = useMemo(() => {
    const terms = normalize(search).split(" ").filter(Boolean);
    return services.filter((service) => {
      if (category !== "all" && service.cat !== category) return false;

      const words = normalize([
        service.name, service.subtitle, service.aliases
      ].join(" ")).split(" ");

      return terms.every((term) =>
        words.some((word) => word.startsWith(term))
      );
    });
  }, [search, category]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!selected || !dialog) return;

    if (!dialog.open) dialog.showModal();
    closeRef.current?.focus();

    // Restore the existing page's scroll setting when the modal closes.
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      if (dialog.open) dialog.close();
      document.body.style.overflow = previousOverflow;
    };
  }, [selected]);

  const updateSearch = (value) => {
    setSearch(value);
    setCategory("all");
  };

  const openService = (service, event) => {
    lastFocus.current = event.currentTarget;
    setFeedback("");
    setSelected(service);
  };

  const closeService = () => {
    setSelected(null);
    setFeedback("");
    requestAnimationFrame(() => lastFocus.current?.focus());
  };

  const handleCopy = async () => {
    if (!selected) return;
    try {
      await navigator.clipboard.writeText(getShareText(selected));
      setFeedback("कागदपत्रांची यादी कॉपी झाली!");
    } catch {
      setFeedback("कॉपी करता आली नाही. WhatsApp शेअर बटण वापरा.");
    }
  };

  return (
    <div className="ow-documents-guide">
      <header className="owdg-header">
        <div className="owdg-header-inner">
          <a className="owdg-brand" href="/" aria-label="OnlineWalaa मुखपृष्ठ">
            <span className="owdg-brand-mark">O<span /></span>
            <div>
              <strong>Online<span>Walaa</span></strong>
              <small>ऑनलाइनवाला</small>
            </div>
          </a>
          <a className="owdg-home-link" href="/">मुखपृष्ठ</a>
        </div>
      </header>

      <main className="owdg-shell">
        <section className="owdg-hero">
          <div className="owdg-hero-content">
            <span className="owdg-hero-tag">ऑनलाइन सेवा • लाखनी</span>
            <h1>कोणत्या सेवेसाठी<br />कोणती <em>कागदपत्रे?</em></h1>
            <p>आवश्यक कागदपत्रांची यादी एका क्लिकवर मिळवा आणि WhatsApp वर सहज शेअर करा.</p>
          </div>
          <div className="owdg-hero-art" aria-hidden="true">
            <div className="owdg-art-circle" />
            <div className="owdg-paper owdg-paper-back" />
            <div className="owdg-paper owdg-paper-front">
              <div className="owdg-paper-title"><span>✓</span><i /></div>
              {[0, 1, 2].map((item) => (
                <div className="owdg-paper-row" key={item}><b>✓</b><i /></div>
              ))}
              <div className="owdg-paper-lines" />
            </div>
            <div className="owdg-art-tick">✓</div>
          </div>
        </section>

        <section className="owdg-finder" aria-label="सेवा शोधा">
          <label htmlFor={searchId}>तुम्हाला कोणती सेवा हवी आहे?</label>
          <div className="owdg-search-box">
            <span className="owdg-search-icon" aria-hidden="true" />
            <input
              id={searchId}
              ref={searchRef}
              type="search"
              autoComplete="off"
              value={search}
              onChange={(event) => updateSearch(event.target.value)}
              placeholder="उदा. पॅन कार्ड, उत्पन्न दाखला, PAN..."
            />
            {search && (
              <button
                type="button"
                className="owdg-clear"
                aria-label="शोध साफ करा"
                onClick={() => {
                  updateSearch("");
                  searchRef.current?.focus();
                }}
              >×</button>
            )}
          </div>
          <div className="owdg-popular">
            <span>लोकप्रिय शोध:</span>
            {["पॅन कार्ड", "उत्पन्न दाखला", "डोमेसाईल"].map((item) => (
              <button type="button" key={item} onClick={() => updateSearch(item)}>
                {item}
              </button>
            ))}
          </div>
        </section>

        <div className="owdg-section-header">
          <div>
            <h2>सर्व सेवा</h2>
            <p>कागदपत्रे पाहण्यासाठी सेवा निवडा.</p>
          </div>
          <span className="owdg-count" aria-live="polite">
            {filteredServices.length} सेवा
          </span>
        </div>
        <div className="owdg-filters" aria-label="सेवांचे प्रकार">
          {Object.entries(categories).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={category === key ? "owdg-active" : ""}
              aria-pressed={category === key}
              onClick={() => setCategory(key)}
            >{label}</button>
          ))}
        </div>

        <div className="owdg-cards">
          {filteredServices.map((service) => (
            <button
              type="button"
              key={service.id}
              className="owdg-service-card"
              data-category={service.cat}
              onClick={(event) => openService(service, event)}
            >
              <span className="owdg-card-icon" aria-hidden="true">{service.icon}</span>
              <span className="owdg-card-body">
                <strong>{service.name}</strong>
                <small>{service.subtitle}</small>
                <span className="owdg-doc-count">{documentsFor(service).length} कागदपत्रांच्या नोंदी</span>
              </span>
              <span className="owdg-card-chevron" aria-hidden="true">›</span>
            </button>
          ))}
        </div>

        {filteredServices.length === 0 && (
          <div className="owdg-empty">
            <div aria-hidden="true">🔎</div>
            <h3>सेवा सापडली नाही</h3>
            <p>दुसरे नाव किंवा इंग्रजीत शोधून पाहा.</p>
            <button type="button" onClick={() => updateSearch("")}>
              सर्व सेवा पहा
            </button>
          </div>
        )}

        <aside className="owdg-notice">
          <span className="owdg-notice-icon" aria-hidden="true">!</span>
          <div>
            <strong>महत्त्वाची सूचना</strong>
            <p>मूळ कागदपत्रे सोबत आणा. ही यादी माहितीपत्रकावर आधारित आहे; अद्ययावत नियम व आवश्यक कागदपत्रे अर्ज करण्यापूर्वी संबंधित कार्यालयाकडून तपासा.</p>
          </div>
        </aside>
      </main>

      <footer>
        <div className="owdg-footer-inner">
          <strong>OnlineWalaa</strong>
          <span>कागदपत्रे मार्गदर्शक • लाखनी परिसर</span>
          <a href="/">onlinewalaa.com</a>
        </div>
      </footer>

      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        onCancel={(event) => {
          event.preventDefault();
          closeService();
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) closeService();
        }}
      >
        {selected && (
          <div className="owdg-dialog-inner">
            <div className="owdg-dialog-head">
              <div className="owdg-card-icon" data-category={selected.cat} aria-hidden="true">
                {selected.icon}
              </div>
              <button ref={closeRef} className="owdg-close" type="button" aria-label="बंद करा" onClick={closeService}>×</button>
            </div>
            <div className="owdg-modal-category">{categories[selected.cat]}</div>
            <h2 id={titleId}>{selected.name}</h2>
            <p className="owdg-modal-sub">आवश्यक कागदपत्रे</p>
            {selected.groups
              ? selected.groups.map((group) => (
                <React.Fragment key={group.title}>
                  <h3>{group.title}</h3>
                  <DocumentList docs={group.docs} />
                </React.Fragment>
              ))
              : <DocumentList docs={selected.docs} />
            }
            {selected.note && <p className="owdg-service-note">{selected.note}</p>}
            <div className="owdg-modal-note">मूळ कागदपत्रे सोबत आणा. अर्जापूर्वी अद्ययावत यादी तपासा.</div>
            <div className="owdg-modal-actions">
              <a
                className="owdg-share"
                href={"https://wa.me/?text=" + encodeURIComponent(getShareText(selected))}
                target="_blank"
                rel="noopener noreferrer"
              >
                <span aria-hidden="true">◉</span> WhatsApp वर शेअर करा
              </a>
              <button className="owdg-copy" type="button" onClick={handleCopy}>
                यादी कॉपी करा
              </button>
            </div>
            <div role="status" className="owdg-feedback">{feedback}</div>
          </div>
        )}
      </dialog>
    </div>
  );
}
