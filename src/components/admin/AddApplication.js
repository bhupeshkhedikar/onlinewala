import { useState, useEffect, useRef } from "react";
import { flushSync } from "react-dom";
import { db, storage } from "./firebase";
// 🔥 NAYA: 'increment' ko import kiya gaya hai
import { doc, updateDoc, increment, collection, getDocs, addDoc, serverTimestamp, query, where, arrayUnion, arrayRemove, onSnapshot, runTransaction } from "firebase/firestore";
import { getFunctions, httpsCallable } from "firebase/functions";
import { ref, uploadBytes, getDownloadURL, uploadBytesResumable, deleteObject } from "firebase/storage";
import "./AddApplication.css";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";

function ServiceIcon({ name }) {
    const paths = {
        application: "M6 3h9l4 4v14H6z M14 3v5h5 M9 13h6 M9 17h5",
        upload: "M12 16V3 M7 8l5-5 5 5 M4 15v6h16v-6",
        folder: "M3 6h7l2 2h9v12H3z",
        library: "M4 3h12v17H4z M8 7h4 M8 11h4 M19 6h2v15H7",
        history: "M3 12a9 9 0 1 0 2-6 M3 4v6h6 M12 7v5l4 2",
        search: "M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14 M15 15l6 6",
        download: "M12 3v12 M7 10l5 5 5-5 M4 17v4h16v-4",
        trash: "M4 6h16 M9 6V3h6v3 M6 6l1 15h10l1-15 M10 10v7 M14 10v7",
        file: "M6 3h9l4 4v14H6z M14 3v5h5",
        close: "M6 6l12 12 M18 6L6 18"
    };
    return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name] || paths.file} /></svg>;
}

export default function AddApplication({ userId, user }) {
    // --- STATES ---
    const [form, setForm] = useState({ name: "", govtFee: "", serviceCharge: "", paid: true, note: "", discountType: "amount", discountValue: "" });
    const [extraServices, setExtraServices] = useState([]);
    const [formFile, setFormFile] = useState(null);
    const [docFile, setDocFile] = useState(null);
    const [isSubmittingApp, setIsSubmittingApp] = useState(false);
    const [isUploadingDocs, setIsUploadingDocs] = useState(false);
    const submitLockRef = useRef(false);
    const docsUploadLockRef = useRef(false);
    const mountedRef = useRef(false);
    const activeUserRef = useRef(userId);
    const invoiceQueueRef = useRef(Promise.resolve());
    const invoiceElementRef = useRef(null);
    const [liveProfile, setLiveProfile] = useState(null);
    const [pendingAppId, setPendingAppId] = useState("");
    const [saveNotice, setSaveNotice] = useState(null);
    const [backgroundCount, setBackgroundCount] = useState(0);
    const [fileInputVersion, setFileInputVersion] = useState(0);

    // Show Firestore local writes immediately (including offline pending writes).
    // The UI never calls an unconfirmed write "saved".
    const liveData = liveProfile?.uid === userId ? liveProfile.data : null;
    const applications = liveData ? (liveData.applications || []) : (user?.applications || []);
    const savedDocuments = liveData ? (liveData.documents || []) : (user?.documents || []);

    useEffect(() => {
        mountedRef.current = true;
        return () => { mountedRef.current = false; };
    }, []);

    useEffect(() => {
        activeUserRef.current = userId;
        setSaveNotice(null);
        setPendingAppId("");
        setPreviewIndex(null);
        setApplicationSearch("");
        setPaymentFilter("all");
        setDocumentSearch("");
        if (!userId) return;
        return onSnapshot(doc(db, "users", userId), { includeMetadataChanges: true }, snap => {
            if (snap.exists()) setLiveProfile({ uid: userId, data: snap.data() });
        }, error => console.error("Application live update failed:", error));
    }, [userId]);

    useEffect(() => {
        if (!isSubmittingApp && !backgroundCount && !isUploadingDocs) return;
        const warn = event => {
            event.preventDefault();
            event.returnValue = "";
        };
        window.addEventListener("beforeunload", warn);
        return () => window.removeEventListener("beforeunload", warn);
    }, [isSubmittingApp, backgroundCount, isUploadingDocs]);


    const [docFiles, setDocFiles] = useState([]);
    const [docMeta, setDocMeta] = useState([]);

    const [previewIndex, setPreviewIndex] = useState(null);
    const [zoom, setZoom] = useState(1);

    // 🔥 INVOICE STATE
    const [invoiceData, setInvoiceData] = useState(null);
    const [activeTab, setActiveTab] = useState("create");
    const [applicationSearch, setApplicationSearch] = useState("");
    const [paymentFilter, setPaymentFilter] = useState("all");
    const [documentSearch, setDocumentSearch] = useState("");
    const previewDialogRef = useRef(null);
    const previewOpen = previewIndex !== null && Boolean(savedDocuments[previewIndex]);

    useEffect(() => {
        if (!previewOpen) return;
        const dialog = previewDialogRef.current;
        if (dialog && !dialog.open) dialog.showModal();
        return () => { if (dialog?.open) dialog.close(); };
    }, [previewOpen]);

    // Category-wise WhatsApp PDF library + application-specific attachments
    const [pdfCategories, setPdfCategories] = useState([]);
    const [selectedCategoryId, setSelectedCategoryId] = useState("");
    const [selectedLibraryDocumentIds, setSelectedLibraryDocumentIds] = useState([]);
    const [individualPdfFiles, setIndividualPdfFiles] = useState([]);
    const [newCategoryName, setNewCategoryName] = useState("");
    const [libraryCategoryId, setLibraryCategoryId] = useState("");
    const [libraryDocType, setLibraryDocType] = useState("question-paper");
    const [libraryPdfFiles, setLibraryPdfFiles] = useState([]);
    const [isSavingLibrary, setIsSavingLibrary] = useState(false);
    const [editingLibraryDoc, setEditingLibraryDoc] = useState(null);
    const [libraryDocDraft, setLibraryDocDraft] = useState({ title: "", type: "other" });

    useEffect(() => {
        const loadPdfCategories = async () => {
            try {
                const snap = await getDocs(collection(db, "applicationDocumentCategories"));
                const categories = snap.docs.map(item => ({ id: item.id, ...item.data() }));
                setPdfCategories(categories.sort((a, b) => String(a.name || "").localeCompare(String(b.name || ""))));
            } catch (error) {
                console.error("PDF category load failed:", error);
            }
        };
        loadPdfCategories();
    }, []);

    const selectedCategory = pdfCategories.find(item => item.id === selectedCategoryId);
    const availableCategoryDocuments = (selectedCategory?.documents || []).filter(item => item.active !== false);
    const selectedCategoryDocuments = availableCategoryDocuments.filter(item => selectedLibraryDocumentIds.includes(item.id));

    const toggleLibraryDocumentSelection = (documentId) => {
        setSelectedLibraryDocumentIds(prev => prev.includes(documentId)
            ? prev.filter(id => id !== documentId)
            : [...prev, documentId]
        );
    };

    const createPdfCategory = async () => {
        const name = newCategoryName.trim();
        if (!name) return alert("Category name enter karein.");
        setIsSavingLibrary(true);
        try {
            const categoryRef = await addDoc(collection(db, "applicationDocumentCategories"), {
                name,
                documents: [],
                active: true,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp()
            });
            const created = { id: categoryRef.id, name, documents: [], active: true };
            setPdfCategories(prev => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
            setLibraryCategoryId(categoryRef.id);
            setNewCategoryName("");
            alert("Category created successfully.");
        } catch (error) {
            console.error(error);
            alert("Category create nahi ho payi.");
        } finally {
            setIsSavingLibrary(false);
        }
    };

    const uploadCategoryPdfs = async () => {
        if (!libraryCategoryId) return alert("Pehle category select karein.");
        if (!libraryPdfFiles.length) return alert("PDF files select karein.");
        if (libraryPdfFiles.some(file => file.type !== "application/pdf")) return alert("Sirf PDF files allowed hain.");
        setIsSavingLibrary(true);
        try {
            const uploaded = await Promise.all(libraryPdfFiles.map(async file => {
                const storagePath = `application-documents/categories/${libraryCategoryId}/${Date.now()}_${file.name}`;
                const fileRef = ref(storage, storagePath);
                await uploadBytes(fileRef, file, { contentType: "application/pdf" });
                return {
                    id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                    title: file.name.replace(/\.pdf$/i, ""),
                    type: libraryDocType,
                    storagePath,
                    url: await getDownloadURL(fileRef),
                    active: true,
                    createdAt: new Date().toISOString()
                };
            }));
            const category = pdfCategories.find(item => item.id === libraryCategoryId);
            const updatedDocuments = [...(category?.documents || []), ...uploaded];
            await updateDoc(doc(db, "applicationDocumentCategories", libraryCategoryId), {
                documents: updatedDocuments,
                updatedAt: serverTimestamp()
            });
            setPdfCategories(prev => prev.map(item => item.id === libraryCategoryId ? { ...item, documents: updatedDocuments } : item));
            setLibraryPdfFiles([]);
            alert(`${uploaded.length} PDF(s) library mein upload ho gaye.`);
        } catch (error) {
            console.error(error);
            alert("PDF upload failed. Firebase Storage rules aur permissions check karein.");
        } finally {
            setIsSavingLibrary(false);
        }
    };

    const startEditLibraryDocument = (category, item) => {
        setEditingLibraryDoc({ categoryId: category.id, documentId: item.id });
        setLibraryDocDraft({ title: item.title || "", type: item.type || "other" });
    };

    const saveLibraryDocument = async () => {
        const title = libraryDocDraft.title.trim();
        if (!title) return alert("Document name enter karein.");
        const category = pdfCategories.find(item => item.id === editingLibraryDoc?.categoryId);
        if (!category) return alert("Category nahi mili.");
        setIsSavingLibrary(true);
        try {
            const updatedDocuments = (category.documents || []).map(item =>
                item.id === editingLibraryDoc.documentId
                    ? { ...item, title, type: libraryDocDraft.type, updatedAt: new Date().toISOString() }
                    : item
            );
            await updateDoc(doc(db, "applicationDocumentCategories", category.id), {
                documents: updatedDocuments,
                updatedAt: serverTimestamp()
            });
            setPdfCategories(prev => prev.map(item => item.id === category.id ? { ...item, documents: updatedDocuments } : item));
            setEditingLibraryDoc(null);
            alert("Document details updated successfully.");
        } catch (error) {
            console.error("Library document update failed:", error);
            alert("Document update nahi ho paya. Firebase permissions check karein.");
        } finally {
            setIsSavingLibrary(false);
        }
    };

    const deleteLibraryDocument = async (category, item) => {
        if (!window.confirm(`Delete '${item.title}'? Ye action undo nahi hoga.`)) return;
        setIsSavingLibrary(true);
        try {
            const updatedDocuments = (category.documents || []).filter(docItem => docItem.id !== item.id);
            await updateDoc(doc(db, "applicationDocumentCategories", category.id), {
                documents: updatedDocuments,
                updatedAt: serverTimestamp()
            });
            setPdfCategories(prev => prev.map(cat => cat.id === category.id ? { ...cat, documents: updatedDocuments } : cat));
            if (item.storagePath) {
                try {
                    await deleteObject(ref(storage, item.storagePath));
                } catch (storageError) {
                    console.warn("Document removed from library, but Storage cleanup failed:", storageError);
                    alert("Document library se delete ho gaya, lekin Storage file delete nahi ho payi. Firebase Storage rules check karein.");
                    return;
                }
            }
            if (editingLibraryDoc?.documentId === item.id) setEditingLibraryDoc(null);
            alert("Document deleted successfully.");
        } catch (error) {
            console.error("Library document delete failed:", error);
            alert("Document delete nahi ho paya. Firebase permissions check karein.");
        } finally {
            setIsSavingLibrary(false);
        }
    };

    // Cleanup object URLs for memory management
    useEffect(() => {
        return () => {
            docFiles.forEach(f => {
                if (f.preview) URL.revokeObjectURL(f.preview);
            });
        };
    }, [docFiles]);

    // --- CALCULATIONS ---
    const baseTotal = Number(form.govtFee || 0) + Number(form.serviceCharge || 0);
    const extraTotal = extraServices.reduce(
        (sum, s) => sum + Number(s.govtFee || 0) + Number(s.serviceCharge || 0),
        0
    );
    const subtotal = baseTotal + extraTotal;
    const rawDiscount = Math.max(0, Number(form.discountValue || 0));
    const discountAmount = form.discountType === "percentage"
        ? Math.min(subtotal, subtotal * Math.min(rawDiscount, 100) / 100)
        : Math.min(subtotal, rawDiscount);
    const total = Math.max(0, subtotal - discountAmount);

    // --- EXTRA SERVICES ---
    const addExtraService = () => setExtraServices([...extraServices, { name: "", govtFee: "", serviceCharge: "" }]);
    const updateExtraService = (i, field, value) => {
        const updated = [...extraServices];
        updated[i] = { ...updated[i], [field]: value };
        setExtraServices(updated);
    };
    const removeExtraService = (i) => setExtraServices(extraServices.filter((_, index) => index !== i));

    // --- FAST APPLICATION SAVE ---
   const makeId = () => doc(collection(db, "users")).id;

    const safeFileName = (fileName) =>
        String(fileName || "file").replace(/[\\/]/g, "_").slice(0, 180);

    const uploadFile = async (file, path, id) => {
        if (!file) return "";
        const fileRef = ref(storage, `${path}/${id}_${safeFileName(file.name)}`);
        await uploadBytes(fileRef, file);
        return getDownloadURL(fileRef);
    };

    // Read the current array inside a transaction rather than overwriting
    // it with a stale copy from a previous render.
    const changeSavedApplication = async (targetUserId, appId, changes) => {
        const userRef = doc(db, "users", targetUserId);
        await runTransaction(db, async tx => {
            const snapshot = await tx.get(userRef);
            if (!snapshot.exists()) throw new Error("Customer not found.");
            const apps = snapshot.data().applications || [];
            const index = apps.findIndex(app => app.applicationId === appId);
            if (index === -1) throw new Error("Application no longer exists.");
            const next = [...apps];
            next[index] = { ...next[index], ...changes };
            tx.update(userRef, { applications: next });
        });
    };

    const handleAdd = async () => {
        if (submitLockRef.current) return;
        if (!user || !userId || !form.name.trim()) {
            return alert("Service Name is required.");
        }
        if (![baseTotal, subtotal, rawDiscount, total].every(Number.isFinite) ||
            Number(form.govtFee || 0) < 0 || Number(form.serviceCharge || 0) < 0 ||
            extraServices.some(item => ![item.govtFee, item.serviceCharge].every(v =>
                Number.isFinite(Number(v || 0)) && Number(v || 0) >= 0))) {
            return alert("Enter valid non-negative amounts.");
        }
        if (individualPdfFiles.some(file =>
            file.type !== "application/pdf" && !/\.pdf$/i.test(file.name))) {
            return alert("Only PDF files are allowed for WhatsApp attachments.");
        }

        const targetUid = userId;
        const customerName = user.name || "Customer";
        const applicationId = makeId();
        const category = pdfCategories.find(item => item.id === selectedCategoryId);
        const categoryDocuments = (category?.documents || []).filter(item =>
            item.active !== false && selectedLibraryDocumentIds.includes(item.id)
        );
        if (categoryDocuments.length + individualPdfFiles.length > 15) {
            return alert("Select a maximum of 15 additional WhatsApp PDFs.");
        }

        submitLockRef.current = true;
        setIsSubmittingApp(true);
        setPendingAppId(applicationId);
        const showNotice = (type, text) => {
            if (mountedRef.current && activeUserRef.current === targetUid) {
                setSaveNotice({ type, text });
            }
        };
        showNotice("pending", formFile || docFile || individualPdfFiles.length
            ? "Uploading selected files… Keep this page open."
            : "Saving application… Waiting for Firebase confirmation.");

        let newApp;
        let slowTimer = setTimeout(() => {
            showNotice("pending", "Network is slow. Selected files are still uploading. Keep this page open.");
        }, 4000);
        try {
            // Upload independent files together; no redundant serial waits.
            const [formUrl, docsUrl, individualDocuments] = await Promise.all([
                uploadFile(formFile, `forms/${targetUid}`, applicationId),
                uploadFile(docFile, `docs/${targetUid}`, applicationId),
                Promise.all(individualPdfFiles.map(async (file, index) => {
                    const storagePath = `application-documents/custom/${targetUid}/${applicationId}_${index}_${safeFileName(file.name)}`;
                    const fileRef = ref(storage, storagePath);
                    await uploadBytes(fileRef, file, { contentType: "application/pdf" });
                    return {
                        title: file.name.replace(/\.pdf$/i, ""),
                        type: "individual", storagePath, url: await getDownloadURL(fileRef)
                    };
                }))
            ]);

            const documentStoragePaths = [...new Set([
                ...categoryDocuments.map(item => item.storagePath).filter(Boolean),
                ...individualDocuments.map(item => item.storagePath).filter(Boolean)
            ])];

            newApp = {
                ...form,
                name: form.name.trim(),
                applicationId,
                govtFee: Number(form.govtFee || 0),
                serviceCharge: Number(form.serviceCharge || 0),
                extraServices,
                subtotal,
                discountType: form.discountType,
                discountValue: rawDiscount,
                discountAmount,
                total,
                date: new Date().toISOString(),
                formUrl,
                docsUrl,
                documentCategoryId: selectedCategoryId || "",
                documentCategoryName: category?.name || "",
                categoryDocuments,
                individualDocuments,
                whatsappDocumentStoragePaths: documentStoragePaths,
                whatsappStatus: "preparing"
            };

            clearTimeout(slowTimer);
            showNotice("pending", "Application queued. Waiting for server confirmation…");
            slowTimer = setTimeout(() => {
                showNotice("pending", "Network is slow or offline. Save is still pending. Keep this page open; do not submit again.");
            }, 4000);

            // One atomic write. Firestore retries its own write; no manual
            // timeout/retry that could add another ticket.
            await updateDoc(doc(db, "users", targetUid), {
                applications: arrayUnion(newApp),
                tickets: increment(1)
            });

            if (mountedRef.current && activeUserRef.current === targetUid) {
                setForm({ name: "", govtFee: "", serviceCharge: "", paid: true, note: "", discountType: "amount", discountValue: "" });
                setExtraServices([]);
                setFormFile(null);
                setDocFile(null);
                setSelectedCategoryId("");
                setSelectedLibraryDocumentIds([]);
                setIndividualPdfFiles([]);
                setFileInputVersion(prev => prev + 1);
            }
            showNotice("success", "Application saved! 1 Free Spin Ticket added. Invoice and WhatsApp are processing separately.");
            if (mountedRef.current) setBackgroundCount(prev => prev + 1);

            // Deliberately not awaited by Save. The button unlocks immediately
            // after Firestore confirms the application and ticket.
            void processInvoiceAndWhatsApp(newApp, targetUid, customerName)
                .finally(() => {
                    if (mountedRef.current) setBackgroundCount(prev => Math.max(0, prev - 1));
                });
        } catch (error) {
            console.error("Application save failed:", error);
            showNotice("error", "Application not confirmed. " + (error?.message || "Please check the network and permissions."));
        } finally {
            clearTimeout(slowTimer);
            submitLockRef.current = false;
            if (mountedRef.current) {
                setIsSubmittingApp(false);
                setPendingAppId("");
            }
        }
    };

    const processInvoiceAndWhatsApp = async (app, targetUid, customerName) => {
        let requestStarted = false;
        try {
            const invoiceResult = await handleDownloadInvoice(app, true, customerName);
            if (!invoiceResult?.blob) throw new Error("Invoice PDF could not be generated.");
            const invoiceStoragePath = `application-invoices/${targetUid}/${app.applicationId}_${invoiceResult.fileName}`;
            await uploadBytes(ref(storage, invoiceStoragePath), invoiceResult.blob, {
                contentType: "application/pdf"
            });

            await changeSavedApplication(targetUid, app.applicationId, {
                invoiceStoragePath,
                whatsappStatus: "sending"
            });

            const functions = getFunctions(undefined, "asia-south1");
            const sendDocuments = httpsCallable(functions, "sendApplicationWhatsAppDocuments", {
                timeout: 540000
            });
            requestStarted = true;
            const result = await sendDocuments({
                userId: targetUid,
                applicationName: app.name,
                subtotal: Number(app.subtotal || 0),
                discountAmount: Number(app.discountAmount || 0),
                total: Number(app.total || 0),
                invoiceStoragePath,
                documentStoragePaths: app.whatsappDocumentStoragePaths
            });

            const data = result.data || {};
            const acceptedCount = Number(data.acceptedCount || 0);
            const failedCount = Number(data.failedCount || 0);
            const whatsappStatus = acceptedCount > 0
                ? (failedCount > 0 ? "partial" : "accepted")
                : "failed";
            await changeSavedApplication(targetUid, app.applicationId, {
                whatsappStatus,
                whatsappBatchId: data.batchId || "",
                whatsappAcceptedCount: acceptedCount,
                whatsappFailedCount: failedCount
            });
        } catch (error) {
            console.error("Background invoice/WhatsApp failed:", error);
            // A timeout after calling the provider may mean it actually sent.
            // Never retry automatically or add another application/ticket.
            try {
                await changeSavedApplication(targetUid, app.applicationId, {
                    whatsappStatus: requestStarted ? "unknown" : "failed",
                    whatsappError: String(error?.message || "Background processing failed").slice(0, 300)
                });
            } catch (statusError) {
                console.error("Could not update WhatsApp status:", statusError);
            }
        }
    };

    const changeExistingApp = async (selected, action) => {
        try {
            const userRef = doc(db, "users", userId);
            await runTransaction(db, async tx => {
                const snap = await tx.get(userRef);
                const apps = snap.data()?.applications || [];
                const i = apps.findIndex(item => selected.applicationId
                    ? item.applicationId === selected.applicationId
                    : JSON.stringify(item) === JSON.stringify(selected));
                if (i < 0) throw new Error("Application changed. Please try again.");
                const next = [...apps];
                if (action === "delete") next.splice(i, 1);
                else next[i] = { ...next[i], paid: !next[i].paid };
                tx.update(userRef, { applications: next });
            });
        } catch (error) {
            console.error(error);
            alert("Application update failed. Check the network and try again.");
        }
    };

    const handleDeleteApp = async (index) => {
        const selected = applications[index];
        if (!selected || selected.applicationId === pendingAppId) return;
        if (!window.confirm("Delete this application?")) return;
        await changeExistingApp(selected, "delete");
    };

    const togglePaid = async (index) => {
        const selected = applications[index];
        if (!selected || selected.applicationId === pendingAppId) return;
        await changeExistingApp(selected, "toggle");
    };

    // Download invoice using the exact OnlineWalaa invoice design from AdminInvoiceDashboard.
    const handleDownloadInvoice = (app, returnBlob = false, customerName = user?.name || "Customer") => {
        const job = invoiceQueueRef.current.then(() => generateInvoice(app, returnBlob, customerName));
        invoiceQueueRef.current = job.catch(() => {});
        return job;
    };

    const generateInvoice = async (app, returnBlob, customerName) => {
        if (!mountedRef.current) throw new Error("Application page was closed before invoice generation.");
        // Commit invoice DOM synchronously, then clone it before network/CPU work.
        flushSync(() => setInvoiceData({ ...app, invoiceCustomerName: customerName }));

        let exportWrapper = null;
        let exportStyle = null;

        try {
            const originalInvoice = invoiceElementRef.current;

            if (!originalInvoice) {
                throw new Error("Invoice template not found.");
            }

            exportWrapper = document.createElement("div");
            exportWrapper.setAttribute("data-invoice-export", "true");
            Object.assign(exportWrapper.style, {
                position: "fixed",
                left: "0",
                top: "0",
                width: "794px",
                height: "1123px",
                background: "#ffffff",
                zIndex: "-1",
                overflow: "hidden",
                opacity: "1",
                pointerEvents: "none",
                "--primary-blue": "#1a73e8",
                "--accent-orange": "#f59e0b"
            });

            const invoiceClone = originalInvoice.cloneNode(true);
            Object.assign(invoiceClone.style, {
                display: "block",
                visibility: "visible",
                position: "relative",
                left: "0",
                top: "0",
                margin: "0",
                marginTop: "0",
                width: "794px",
                height: "1123px",
                minHeight: "1123px",
                background: "#ffffff",
                overflow: "hidden",
                boxSizing: "border-box"
            });

            exportWrapper.appendChild(invoiceClone);
            document.body.appendChild(exportWrapper);

            exportStyle = document.createElement("style");
            exportStyle.setAttribute("data-invoice-export-style", "true");
            exportStyle.textContent = `
                * {
                    box-sizing: border-box;
                }

                [data-invoice-export="true"] {
                    width: 794px !important;
                    height: 1123px !important;
                    min-width: 794px !important;
                    min-height: 1123px !important;
                    background: #ffffff !important;
                    overflow: hidden !important;
                    font-family: "Segoe UI", Arial, sans-serif !important;
                }

                [data-invoice-export="true"]
                .exact-invoice-container {
                    display: block !important;
                    visibility: visible !important;
                    position: relative !important;
                    width: 794px !important;
                    height: 1123px !important;
                    min-height: 1123px !important;
                    margin: 0 !important;
                    padding: 0 !important;
                    background: #ffffff !important;
                    overflow: hidden !important;
                    position: relative !important;
                    -webkit-print-color-adjust: exact !important;
                    print-color-adjust: exact !important;
                }

                [data-invoice-export="true"]
                .top-wave-container {
                    position: absolute !important;
                    top: 0 !important;
                    right: 0 !important;
                    width: 450px !important;
                    height: 200px !important;
                    z-index: 10 !important;
                }

                [data-invoice-export="true"]
                .top-svg {
                    width: 100% !important;
                    height: 100% !important;
                }

                [data-invoice-export="true"]
                .title-inside-wave {
                    position: absolute !important;
                    top: 40px !important;
                    right: 50px !important;
                    text-align: right !important;
                    color: white !important;
                }

                [data-invoice-export="true"]
                .title-inside-wave h1 {
                    margin: 0 !important;
                    font-size: 32px !important;
                    font-weight: 800 !important;
                    letter-spacing: 2px !important;
                }

                [data-invoice-export="true"]
                .invoice-header-exact {
                    display: flex !important;
                    justify-content: space-between !important;
                    padding: 40px 50px 30px !important;
                    position: relative !important;
                    z-index: 5 !important;
                }

                [data-invoice-export="true"]
                .exact-logo-design {
                    display: inline-block !important;
                    text-align: center !important;
                    margin-bottom: 40px !important;
                }

                [data-invoice-export="true"]
                .exact-logo-design h2 {
                    font-size: 38px !important;
                    color: #1a73e8 !important;
                    margin: 0 !important;
                    font-weight: 800 !important;
                    line-height: 1.1 !important;
                }

                [data-invoice-export="true"]
                .exact-logo-design h2 span {
                    color: #f59e0b !important;
                }

                [data-invoice-export="true"]
                .tag-gray {
                    color: #64748b !important;
                    font-size: 14px !important;
                    font-weight: 700 !important;
                    margin: 4px 0 0 !important;
                }

                [data-invoice-export="true"]
                .tag-orange {
                    color: #f59e0b !important;
                    font-size: 13px !important;
                    font-weight: 700 !important;
                    margin: 2px 0 0 !important;
                }

                [data-invoice-export="true"]
                .site-url {
                    color: #64748b !important;
                    font-size: 12px !important;
                    font-weight: 700 !important;
                    margin: 4px 0 0 !important;
                }

                [data-invoice-export="true"]
                .site-url span {
                    color: #f59e0b !important;
                }

                [data-invoice-export="true"]
                .bill-to-box {
                    margin-top: 10px !important;
                }

                [data-invoice-export="true"]
                .sub-label {
                    font-size: 12px !important;
                    color: #666 !important;
                    margin: 0 0 5px !important;
                    font-weight: 600 !important;
                }

                [data-invoice-export="true"]
                .client-name {
                    margin: 0 0 5px !important;
                    font-size: 18px !important;
                    color: #1a73e8 !important;
                    font-weight: 800 !important;
                }

                [data-invoice-export="true"]
                .right-head {
                    padding-top: 120px !important;
                }

                [data-invoice-export="true"]
                .meta-table {
                    border-collapse: collapse !important;
                    font-size: 12px !important;
                    margin-top: 9px !important;
                }

                [data-invoice-export="true"]
                .meta-table td {
                    padding: 4px 10px !important;
                }

                [data-invoice-export="true"]
                .meta-label {
                    font-weight: 700 !important;
                    color: #1a73e8 !important;
                    text-align: right !important;
                }

                [data-invoice-export="true"]
                .meta-value {
                    color: #555 !important;
                    text-align: left !important;
                    font-weight: 600 !important;
                }

                [data-invoice-export="true"]
                .exact-table-wrapper {
                    padding: 0 50px !important;
                    margin-bottom: 30px !important;
                }

                [data-invoice-export="true"]
                .exact-table {
                    width: 100% !important;
                    border-collapse: collapse !important;
                    font-size: 13px !important;
                }

                [data-invoice-export="true"]
                .exact-table thead tr {
                    background: #1a73e8 !important;
                    color: #ffffff !important;
                }

                [data-invoice-export="true"]
                .exact-table th {
                    padding: 12px !important;
                    font-weight: 600 !important;
                }

                [data-invoice-export="true"]
                .th-left {
                    border-top-left-radius: 20px !important;
                    border-bottom-left-radius: 20px !important;
                }

                [data-invoice-export="true"]
                .th-right {
                    border-top-right-radius: 20px !important;
                    border-bottom-right-radius: 20px !important;
                }

                [data-invoice-export="true"]
                .exact-table td {
                    padding: 15px 10px !important;
                    border-bottom: 1px solid #e2e8f0 !important;
                    color: #1e293b !important;
                }

                [data-invoice-export="true"]
                .text-center {
                    text-align: center !important;
                }

                [data-invoice-export="true"]
                .text-left {
                    text-align: left !important;
                }

                [data-invoice-export="true"]
                .exact-bottom-grid {
                    display: flex !important;
                    justify-content: space-between !important;
                    padding: 10px 50px !important;
                }

                [data-invoice-export="true"]
                .notes-col {
                    width: 45% !important;
                }

                [data-invoice-export="true"]
                .col-title {
                    font-size: 12px !important;
                    color: #1a73e8 !important;
                    font-weight: 700 !important;
                    margin: 0 0 5px !important;
                }

                [data-invoice-export="true"]
                .col-desc {
                    font-size: 12px !important;
                    color: #64748b !important;
                    margin: 0 !important;
                    line-height: 1.5 !important;
                    font-weight: 500 !important;
                }

                [data-invoice-export="true"]
                .status-indicator {
                    margin-top: 15px !important;
                    font-size: 13px !important;
                    font-weight: 600 !important;
                    color: #1a73e8 !important;
                }

                [data-invoice-export="true"]
                .totals-col {
                    width: 38% !important;
                    padding-right: 10px !important;
                }

                [data-invoice-export="true"]
                .tot-row {
                    display: flex !important;
                    justify-content: space-between !important;
                    font-size: 13px !important;
                    color: #1a73e8 !important;
                    font-weight: 600 !important;
                    padding: 6px 10px !important;
                }

                [data-invoice-export="true"]
                .grand-tot-pill {
                    display: flex !important;
                    justify-content: space-between !important;
                    align-items: center !important;
                    background: #1a73e8 !important;
                    border-radius: 20px !important;
                    padding: 6px 15px 6px 6px !important;
                    margin-top: 10px !important;
                    color: #ffffff !important;
                }

                [data-invoice-export="true"]
                .pill-badge {
                    background: #f59e0b !important;
                    color: #ffffff !important;
                    padding: 4px 15px !important;
                    border-radius: 15px !important;
                    font-size: 12px !important;
                    font-weight: 700 !important;
                }

                [data-invoice-export="true"]
                .pill-amount {
                    font-size: 16px !important;
                    font-weight: 700 !important;
                }

                [data-invoice-export="true"]
                .thank-you-section {
                    text-align: center !important;
                    margin-top: 20px !important;
                    padding: 15px 0 !important;
                }

                [data-invoice-export="true"]
                .thank-you-title {
                    color: #1a73e8 !important;
                    font-size: 20px !important;
                    font-weight: 800 !important;
                    margin: 0 0 5px !important;
                    letter-spacing: 1px !important;
                }

                [data-invoice-export="true"]
                .visit-again-text {
                    color: #64748b !important;
                    font-size: 13px !important;
                    margin: 0 !important;
                    font-weight: 600 !important;
                    line-height: 1.4 !important;
                }

                [data-invoice-export="true"]
                .exact-footer-sig {
                    display: flex !important;
                    justify-content: space-between !important;
                    align-items: center !important;
                    padding: 40px 50px !important;
                    position: absolute !important;
                    bottom: 140px !important;
                    left: 0 !important;
                    width: 100% !important;
                    box-sizing: border-box !important;
                }

                [data-invoice-export="true"]
                .query-box {
                    width: 45% !important;
                }

                [data-invoice-export="true"]
                .no-sig-text {
                    font-size: 10px !important;
                    color: #94a3b8 !important;
                    margin-top: 10px !important;
                    font-style: italic !important;
                }

                [data-invoice-export="true"]
                .spin-win-banner-horizontal {
                    width: 48% !important;
                    background: linear-gradient(
                        90deg,
                        #ea580c 0%,
                        #f97316 100%
                    ) !important;
                    padding: 10px 15px !important;
                    border-radius: 12px !important;
                    color: #ffffff !important;
                    display: flex !important;
                    align-items: center !important;
                    justify-content: space-between !important;
                    box-shadow:
                        0 4px 10px
                        rgba(234, 88, 12, 0.2) !important;
                }

                [data-invoice-export="true"]
                .banner-text-content {
                    flex: 1 !important;
                    text-align: left !important;
                }

                [data-invoice-export="true"]
                .banner-title {
                    display: block !important;
                    font-size: 15px !important;
                    font-weight: 800 !important;
                    margin-bottom: 4px !important;
                }

                [data-invoice-export="true"]
                .banner-desc {
                    font-size: 11px !important;
                    margin: 0 0 8px !important;
                    line-height: 1.3 !important;
                    color: #fff7ed !important;
                }

                [data-invoice-export="true"]
                .banner-link {
                    display: inline-block !important;
                    background: #ffffff !important;
                    color: #ea580c !important;
                    padding: 4px 10px !important;
                    border-radius: 15px !important;
                    font-size: 11px !important;
                    font-weight: 800 !important;
                    letter-spacing: 0.5px !important;
                }

                [data-invoice-export="true"]
                .banner-illustration-wheel {
                    width: 75px !important;
                    height: 80px !important;
                    flex-shrink: 0 !important;
                    margin-left: 15px !important;
                }

                [data-invoice-export="true"]
                .bottom-wave-container {
                    position: absolute !important;
                    bottom: 0 !important;
                    left: 0 !important;
                    width: 100% !important;
                    height: 120px !important;
                    z-index: 10 !important;
                }

                [data-invoice-export="true"]
                .bottom-svg {
                    width: 100% !important;
                    height: 100% !important;
                }
            `;
            document.head.appendChild(exportStyle);

            if (document.fonts?.ready) {
                await Promise.race([
                    document.fonts.ready,
                    new Promise(resolve => setTimeout(resolve, 2500))
                ]);
            }

            // Let UI paint before the expensive PDF rasterization.
            await new Promise(resolve => setTimeout(resolve, 0));

            const canvas = await html2canvas(invoiceClone, {
                scale: returnBlob ? 1.4 : 2,
                width: 794,
                height: 1123,
                windowWidth: 794,
                windowHeight: 1123,
                backgroundColor: "#ffffff",
                useCORS: true,
                allowTaint: false,
                logging: false,
                imageTimeout: 15000,
                scrollX: 0,
                scrollY: 0
            });

            if (!canvas || !canvas.width || !canvas.height) {
                throw new Error("Invoice PDF canvas is empty.");
            }

            const pdf = new jsPDF({
                orientation: "portrait",
                unit: "mm",
                format: "a4",
                compress: true
            });

            const pageWidth = pdf.internal.pageSize.getWidth();
            const pageHeight = pdf.internal.pageSize.getHeight();
            const scale = Math.min(
                pageWidth / canvas.width,
                pageHeight / canvas.height
            );
            const imageWidth = canvas.width * scale;
            const imageHeight = canvas.height * scale;
            const x = (pageWidth - imageWidth) / 2;
            const y = (pageHeight - imageHeight) / 2;

            pdf.addImage(
                canvas.toDataURL("image/jpeg", returnBlob ? 0.86 : 0.98),
                "JPEG",
                x,
                y,
                imageWidth,
                imageHeight
            );

            const invoiceDate = app?.date?.seconds
                ? new Date(app.date.seconds * 1000)
                : app?.date
                    ? new Date(app.date)
                    : new Date();
            const validDate = Number.isNaN(invoiceDate.getTime())
                ? new Date()
                : invoiceDate;
            const datePart = validDate
                .toLocaleDateString("en-IN")
                .replace(/\//g, "-");
            const safeName = String(customerName || "Customer")
                .trim()
                .replace(/[^a-zA-Z0-9_-]/g, "_")
                .slice(0, 60) || "Customer";
            const invoiceNumber = app?.invoiceNumber ||
                `INV-${String(validDate.getTime()).slice(-6)}`;

            const fileName = `Invoice-${safeName}-${datePart}-${invoiceNumber}.pdf`;
            if (returnBlob) {
                return { blob: pdf.output("blob"), fileName };
            }
            pdf.save(fileName);
        } catch (error) {
            console.error("Invoice PDF generation failed:", error);
            if (returnBlob) throw error;
            alert("Invoice PDF डाउनलोड नहीं हो पाया। कृपया दोबारा कोशिश करें।");
        } finally {
            if (exportWrapper) exportWrapper.remove();
            if (exportStyle) exportStyle.remove();
            if (mountedRef.current) setInvoiceData(null);
        }
    };

    // --- DOCUMENT UPLOAD ---
    const handleFileSelect = (e) => {
        const files = Array.from(e.target.files).map(file => ({
            file,
            preview: file.type.includes("image") ? URL.createObjectURL(file) : null
        }));
        setDocFiles(files);
        setDocMeta(files.map(() => ({ title: "", subtitle: "", progress: 0, status: "Pending" })));
    };

    const formatInvoiceDate = (dateVal) => {
        if (!dateVal) return new Date().toLocaleString('en-IN');
        if (dateVal.seconds) return new Date(dateVal.seconds * 1000).toLocaleString('en-IN');
        const d = new Date(dateVal);
        return isNaN(d.getTime()) ? new Date().toLocaleString('en-IN') : d.toLocaleString('en-IN');
    };

    const handleUploadDocs = async () => {
        if (!user || !userId || !docFiles.length || docsUploadLockRef.current) return;
        docsUploadLockRef.current = true;
        setIsUploadingDocs(true);
        const targetUid = userId;
        const files = [...docFiles];
        const metadata = [...docMeta];
        const uploaded = [];
        const uploadOne = async ({ file }, i) => {
            const fileRef = ref(storage, `userDocs/${targetUid}/${makeId()}_${safeFileName(file.name)}`);
            const task = uploadBytesResumable(fileRef, file);
            await new Promise((resolve, reject) => {
                task.on("state_changed", snapshot => {
                    const progress = Math.round(snapshot.bytesTransferred / Math.max(1, snapshot.totalBytes) * 100);
                    setDocMeta(prev => prev.map((item, index) => index === i
                        ? { ...item, progress, status: "Uploading..." } : item));
                }, reject, resolve);
            });
            const url = await getDownloadURL(task.snapshot.ref);
            setDocMeta(prev => prev.map((item, index) => index === i
                ? { ...item, progress: 100, status: "Done ✅" } : item));
            return { url, name: file.name, size: (file.size / 1024).toFixed(1) + " KB",
                type: file.type, title: metadata[i]?.title || file.name,
                subtitle: metadata[i]?.subtitle || "" };
        };
        try {
            for (let i = 0; i < files.length; i += 3) {
                const batch = await Promise.all(files.slice(i, i + 3).map((item, index) => uploadOne(item, i + index)));
                uploaded.push(...batch);
            }
            await updateDoc(doc(db, "users", targetUid), { documents: arrayUnion(...uploaded) });
            if (mountedRef.current && activeUserRef.current === targetUid) {
                setDocFiles([]);
                setDocMeta([]);
            }
        } catch (error) {
            console.error(error);
            alert("Upload failed. Check the connection and try again.");
        } finally {
            docsUploadLockRef.current = false;
            if (mountedRef.current) setIsUploadingDocs(false);
        }
    };

    const handleDeleteDoc = async (index) => {
        const selected = savedDocuments[index];
        if (!selected || !window.confirm("Delete this document?")) return;
        try {
            await updateDoc(doc(db, "users", userId), { documents: arrayRemove(selected) });
            setPreviewIndex(null);
        } catch (error) {
            console.error(error);
            alert("Document delete failed.");
        }
    };

    const shownApplications = applications.map((app, i) => ({ app, i })).filter(({ app }) => {
        const matchesSearch = [app.name, app.note, app.invoiceNumber].some(value =>
            String(value || "").toLowerCase().includes(applicationSearch.trim().toLowerCase()));
        return matchesSearch && (paymentFilter === "all" || Boolean(app.paid) === (paymentFilter === "paid"));
    });
    const shownDocuments = savedDocuments.map((d, i) => ({ d, i })).filter(({ d }) =>
        [d.title, d.name, d.subtitle].some(value => String(value || "").toLowerCase().includes(documentSearch.trim().toLowerCase())));
    const tabs = [
        { id: "create", label: "Applications", detail: "Create & manage", icon: "application" },
        { id: "upload", label: "Upload files", detail: "Add documents", icon: "upload" },
        { id: "saved", label: "Saved files", detail: `${savedDocuments.length} saved`, icon: "folder" },
        { id: "library", label: "PDF library", detail: "Category PDFs", icon: "library" }
    ];
    const closePreview = () => { setPreviewIndex(null); setZoom(1); };

    return (
        <div className="aa-wrapper">
            <header className="aa-tabs-header">
                <div className="aa-tabs-title-wrap">
                    <h1 className="aa-tabs-title">User services</h1>
                    <p className="aa-tabs-subtitle">{user?.name ? `Managing services for ${user.name}` : "Create applications and organize documents."}</p>
                </div>
                <div className="aa-header-stats">
                    <div className="aa-tabs-count"><span>Applications</span><strong>{applications.length}</strong></div>
                    <div className="aa-tabs-count"><span>Saved files</span><strong>{savedDocuments.length}</strong></div>
                </div>
            </header>

            <nav className="aa-tabs-nav" aria-label="User services">
                {tabs.map(tab => (
                    <button type="button" key={tab.id} className={`aa-tab ${activeTab === tab.id ? "active" : ""}`} onClick={() => setActiveTab(tab.id)} aria-pressed={activeTab === tab.id}>
                        <span className="aa-tab-icon"><ServiceIcon name={tab.icon} /></span>
                        <span className="aa-tab-copy"><strong>{tab.label}</strong><small>{tab.detail}</small></span>
                    </button>
                ))}
            </nav>

            {activeTab === "create" && (
                <div className="aa-tab-panel">
                    <div className="aa-layout">
                <div className="aa-col-left">
                    {/* Add App Card */}
                    <div className="aa-card">
                        <div className="aa-card-heading"><span className="aa-heading-icon"><ServiceIcon name="application" /></span><div><h2 className="aa-heading">Create application</h2><p>Enter service and payment details.</p></div></div>
                        <fieldset disabled={isSubmittingApp} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>

                        <div className="aa-form-group">
                            <label className="aa-label">Service Name</label>
                            <input
                                className="aa-input"
                                list="onlinewalaa-service-name-options"
                                placeholder="Select a service or type a custom service name"
                                value={form.name}
                                onChange={e => setForm({ ...form, name: e.target.value })}
                            />
                            <datalist id="onlinewalaa-service-name-options">
                                <option value="PAN Card Apply / Correction" />
                                <option value="Aadhaar Card Update" />
                                <option value="Passport Apply / Renewal" />
                                <option value="Voter ID Apply / Correction" />
                                <option value="Ration Card Apply / Update" />
                                <option value="Income Certificate" />
                                <option value="Caste Certificate" />
                                <option value="Domicile Certificate" />
                                <option value="Non-Creamy Layer Certificate" />
                                <option value="Birth Certificate" />
                                <option value="Police Bharti Form" />
                                <option value="Government Job Application Form" />
                                <option value="Railway Recruitment Form" />
                                <option value="Scholarship Form" />
                                <option value="College / Admission Form" />
                                <option value="Exam Application Form" />
                                <option value="Driving Licence Apply / Renewal" />
                                <option value="Learning Licence" />
                                <option value="e-Shram Card" />
                                <option value="Ayushman Bharat Card" />
                            </datalist>
                            <small style={{ display: "block", marginTop: 5, color: "#64748b" }}>
                                Dropdown se service select karein ya apna custom service name type karein.
                            </small>
                        </div>

                        <div className="aa-row-split">
                            <div className="aa-form-group">
                                <label className="aa-label">Govt Fee (₹)</label>
                                <input className="aa-input" type="number" placeholder="0" value={form.govtFee} onChange={e => setForm({ ...form, govtFee: e.target.value })} />
                            </div>
                            <div className="aa-form-group">
                                <label className="aa-label">Service Charge (₹)</label>
                                <input className="aa-input" type="number" placeholder="0" value={form.serviceCharge} onChange={e => setForm({ ...form, serviceCharge: e.target.value })} />
                            </div>
                        </div>

                        <div className="aa-form-group">
                            <label className="aa-label">Payment Status</label>
                            <select className="aa-select" value={form.paid} onChange={e => setForm({ ...form, paid: e.target.value === "true" })}>
                                <option value="true">Paid</option>
                                <option value="false">Pending</option>
                            </select>
                        </div>

                        {/* 🔥 Added Note Field */}
                        <div className="aa-form-group">
                            <label className="aa-label">Extra Note (Optional)</label>
                            <textarea 
                                className="aa-input" 
                                placeholder="Add any additional details, status updates, or internal notes here..." 
                                value={form.note} 
                                onChange={e => setForm({ ...form, note: e.target.value })} 
                                rows="3"
                                style={{ resize: 'vertical' }}
                            />
                        </div>

                        {/* Extra Services Box */}
                        <div className="aa-extras-box">
                            <div className="aa-extras-header">
                                <span className="aa-subheading">Additional Services</span>
                                <button type="button" className="aa-btn-text" onClick={addExtraService}>+ Add Item</button>
                            </div>

                            {extraServices.map((s, i) => (
                                <div key={i} className="aa-extra-item">
                                    <input className="aa-input aa-flex-2" placeholder="Item Name" value={s.name} onChange={e => updateExtraService(i, "name", e.target.value)} />
                                    <input className="aa-input aa-flex-1" type="number" placeholder="Govt" value={s.govtFee} onChange={e => updateExtraService(i, "govtFee", e.target.value)} />
                                    <input className="aa-input aa-flex-1" type="number" placeholder="Fee" value={s.serviceCharge} onChange={e => updateExtraService(i, "serviceCharge", e.target.value)} />
                                    <button type="button" className="aa-btn-del" aria-label="Remove additional service" onClick={() => removeExtraService(i)}>✕</button>
                                </div>
                            ))}
                        </div>

                        {/* Discount Settings */}
                        <div className="aa-extras-box">
                            <div className="aa-extras-header">
                                <span className="aa-subheading">Discount</span>
                            </div>
                            <div className="aa-row-split">
                                <div className="aa-form-group">
                                    <label className="aa-label">Discount Type</label>
                                    <select
                                        className="aa-select"
                                        value={form.discountType}
                                        onChange={e => setForm({ ...form, discountType: e.target.value, discountValue: "" })}
                                    >
                                        <option value="amount">Fixed Amount (₹)</option>
                                        <option value="percentage">Percentage (%)</option>
                                    </select>
                                </div>
                                <div className="aa-form-group">
                                    <label className="aa-label">
                                        Discount {form.discountType === "percentage" ? "(%)" : "(₹)"}
                                    </label>
                                    <input
                                        className="aa-input"
                                        type="number"
                                        min="0"
                                        max={form.discountType === "percentage" ? "100" : subtotal}
                                        step="0.01"
                                        placeholder={form.discountType === "percentage" ? "e.g. 10" : "e.g. 100"}
                                        value={form.discountValue}
                                        onChange={e => setForm({ ...form, discountValue: e.target.value })}
                                    />
                                </div>
                            </div>
                            <p style={{ margin: "4px 0 0", color: "#16803c", fontSize: "0.9rem" }}>
                                Discount: ₹{discountAmount.toFixed(2)}
                            </p>
                        </div>

                        {/* Category PDF selection and individual application PDFs */}
                        <div className="aa-extras-box">
                            <div className="aa-extras-header"><span className="aa-subheading">WhatsApp PDF Documents</span></div>
                            <div className="aa-form-group">
                                <label className="aa-label">Select Document Category</label>
                                <select className="aa-select" value={selectedCategoryId} onChange={e => { setSelectedCategoryId(e.target.value); setSelectedLibraryDocumentIds([]); }}>
                                    <option value="">No category documents</option>
                                    {pdfCategories.filter(item => item.active !== false).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
                                </select>
                                {availableCategoryDocuments.length > 0 && (
                                    <div style={{ marginTop: 10, display: "grid", gap: 8 }}>
                                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                                            <strong style={{ fontSize: 13 }}>Choose PDFs to attach</strong>
                                            <div style={{ display: "flex", gap: 8 }}>
                                                <button type="button" className="aa-btn-text" onClick={() => setSelectedLibraryDocumentIds(availableCategoryDocuments.map(item => item.id))}>Select all</button>
                                                <button type="button" className="aa-btn-text" onClick={() => setSelectedLibraryDocumentIds([])}>Clear</button>
                                            </div>
                                        </div>
                                        {availableCategoryDocuments.map(item => (
                                            <label key={item.id} style={{ display: "flex", alignItems: "flex-start", gap: 9, padding: "8px 10px", border: "1px solid #e2e8f0", borderRadius: 8, cursor: "pointer" }}>
                                                <input type="checkbox" checked={selectedLibraryDocumentIds.includes(item.id)} onChange={() => toggleLibraryDocumentSelection(item.id)} style={{ marginTop: 3 }} />
                                                <span style={{ minWidth: 0 }}>
                                                    <span style={{ display: "block", fontWeight: 600 }}>{item.title || "Untitled PDF"}</span>
                                                    <small style={{ color: "#64748b" }}>{String(item.type || "other").replace(/-/g, " ")}</small>
                                                </span>
                                            </label>
                                        ))}
                                        <small style={{ color: "#16803c" }}>{selectedCategoryDocuments.length} PDF(s) selected for this application.</small>
                                    </div>
                                )}
                                {selectedCategoryId && availableCategoryDocuments.length === 0 && <small>No active PDFs available in this category.</small>}
                            </div>
                            <div className="aa-form-group">
                                <label className="aa-label">Extra PDFs for this application (Optional)</label>
                                <input key={`extra-${fileInputVersion}`} className="aa-file-input" type="file" accept="application/pdf,.pdf" multiple onChange={e => setIndividualPdfFiles(Array.from(e.target.files || []))} />
                                {individualPdfFiles.length > 0 && <small>{individualPdfFiles.map(file => file.name).join(", ")}</small>}
                            </div>
                            <p style={{ margin: "6px 0 0", color: "#64748b", fontSize: "12px" }}>Files are saved with the application. WhatsApp PDF sending will be enabled after the Meta document template is approved.</p>
                        </div>

                        {/* File Attachments */}
                        <div className="aa-file-row">
                            <div className="aa-form-group">
                                <label className="aa-label">App Form (Optional)</label>
                                <input key={`form-${fileInputVersion}`} className="aa-file-input" type="file" onChange={e => setFormFile(e.target.files[0])} />
                            </div>
                            <div className="aa-form-group">
                                <label className="aa-label">Support Doc (Optional)</label>
                                <input key={`doc-${fileInputVersion}`} className="aa-file-input" type="file" onChange={e => setDocFile(e.target.files[0])} />
                            </div>
                        </div>

                        {/* Total Area */}
                        <div className="aa-total-banner">
                            <div className="aa-total-line"><span>Subtotal</span><strong>₹{subtotal.toFixed(2)}</strong></div>
                            <div className="aa-total-line aa-discount-line"><span>Discount</span><strong>−₹{discountAmount.toFixed(2)}</strong></div>
                            <div className="aa-total-final"><span>Final amount</span><h3>₹{total.toFixed(2)}</h3></div>
                        </div>

                        <button className="aa-btn-primary" onClick={handleAdd} disabled={isSubmittingApp}>
                            {isSubmittingApp ? "Saving application…" : "Submit Application"}
                        </button>
                        </fieldset>
                        {saveNotice && (
                            <div role="status" aria-live="polite" style={{
                                marginTop: 10, padding: "10px 12px", borderRadius: 8, fontSize: 13,
                                background: saveNotice.type === "success" ? "#ecfdf5" : saveNotice.type === "error" ? "#fef2f2" : "#fffbeb",
                                color: saveNotice.type === "success" ? "#166534" : saveNotice.type === "error" ? "#991b1b" : "#92400e"
                            }}>{saveNotice.text}</div>
                        )}
                        {backgroundCount > 0 && (
                            <p role="status" style={{ color: "#64748b", fontSize: 12, marginTop: 8 }}>
                                {backgroundCount} invoice/WhatsApp job(s) processing. Keep this page open until complete.
                            </p>
                        )}
                    </div>
                </div>
                        <div className="aa-col-right">
                    {/* Applications List */}
                    <div className="aa-card">
                        <div className="aa-card-heading"><span className="aa-heading-icon"><ServiceIcon name="history" /></span><div><h2 className="aa-heading">Application history</h2><p>{applications.length} applications</p></div></div>
                        <div className="aa-filter-row">
                            <div className="aa-search"><ServiceIcon name="search" /><input type="search" aria-label="Search applications" placeholder="Search service, invoice or note" value={applicationSearch} onChange={e => setApplicationSearch(e.target.value)} /></div>
                            <select className="aa-select" aria-label="Filter by payment status" value={paymentFilter} onChange={e => setPaymentFilter(e.target.value)}><option value="all">All payments</option><option value="paid">Paid</option><option value="pending">Pending</option></select>
                        </div>
                        <div className="aa-list">
                            {!shownApplications.length && <div className="aa-empty"><ServiceIcon name="history" /><strong>{applications.length ? "No matching applications" : "No applications yet"}</strong><span>{applications.length ? "Try a different search or payment filter." : "New applications will appear here."}</span></div>}

                            {shownApplications.map(({ app, i }) => (
                                <div key={app.applicationId || i} className="aa-list-item">

                                    <div className="aa-list-header">
                                        <div className="aa-list-title-group">
                                            <span className="aa-list-title">{app.name}</span>
                                            {app.applicationId === pendingAppId ? (
                                                <small style={{ color: "#9a6700" }}>⏳ Save pending</small>
                                            ) : app.whatsappStatus && (
                                                <small style={{ color: ["failed", "partial", "unknown"].includes(app.whatsappStatus) ? "#b45309" : "#64748b" }}>
                                                    WhatsApp: {({ preparing: "Preparing invoice", sending: "Sending PDFs…", accepted: "Accepted by WhatsApp", partial: "Some PDFs not accepted", failed: "Failed — application saved", unknown: "Check WhatsApp logs before retry" })[app.whatsappStatus] || app.whatsappStatus}
                                                </small>
                                            )}
                                            <span className="aa-list-date">{formatInvoiceDate(app.date)}</span>
                                        </div>

                                        <div className="aa-list-actions">
                                            <button type="button" className={`aa-badge ${app.paid ? "aa-badge-paid" : "aa-badge-pending"}`} disabled={app.applicationId === pendingAppId} onClick={() => togglePaid(i)} title="Change payment status" aria-label={app.paid ? "Mark payment pending" : "Mark payment paid"}>{app.paid ? "Paid" : "Pending"}</button>
                                            <button type="button" className="aa-btn-icon-blue" disabled={app.applicationId === pendingAppId} onClick={() => handleDownloadInvoice(app).catch(error => console.error(error))} title="Download Invoice PDF" aria-label="Download invoice"><ServiceIcon name="download" /></button>
                                            <button type="button" className="aa-btn-icon-red" disabled={app.applicationId === pendingAppId} onClick={() => handleDeleteApp(i)} title="Delete application" aria-label="Delete application"><ServiceIcon name="trash" /></button>
                                        </div>
                                    </div>

                                    {/* 🔥 Added Optional Note Display */}
                                    {app.note && (
                                        <div style={{ fontSize: '0.85rem', color: '#666', marginBottom: '8px', fontStyle: 'italic' }}>
                                            <strong>Note:</strong> {app.note}
                                        </div>
                                    )}

                                    <div className="aa-list-price"><small>Total amount</small><strong>₹{app.total}</strong></div>

                                    {app.extraServices?.length > 0 && (
                                        <div className="aa-list-extras">
                                            {app.extraServices.map((s, j) => (
                                                <div key={j} className="aa-list-extra-row">
                                                    <span>{s.name}</span>
                                                    <span>₹{Number(s.govtFee) + Number(s.serviceCharge)}</span>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>


                        </div>
                    </div>
                </div>
            )}

            {activeTab === "upload" && (
                <div className="aa-tab-panel aa-single-panel">
                    <div className="aa-card aa-single-card">
                        <div className="aa-card-heading"><span className="aa-heading-icon"><ServiceIcon name="upload" /></span><div><h2 className="aa-heading">Upload documents</h2><p>Select files, add details and confirm uploads.</p></div></div>
                    {/* Upload Documents Card */}
                    <div className="aa-card">
                        <h2 className="aa-heading">Upload Documents</h2>
                        <div className="aa-upload-trigger">
                            <label className="aa-upload-picker">
                                <input type="file" multiple onChange={handleFileSelect} disabled={isUploadingDocs} aria-label="Choose documents to upload" />
                                <span className="aa-upload-icon"><ServiceIcon name="upload" /></span>
                                <strong>Choose files to upload</strong>
                                <small>{isUploadingDocs ? "Upload in progress…" : "Browse your device • multiple files supported"}</small>
                            </label>
                        </div>

                        {docFiles.length > 0 && (
                            <div className="aa-upload-queue">
                                {docFiles.map((f, i) => (
                                    <div key={i} className="aa-queue-item">
                                        {f.preview ? <img src={f.preview} className="aa-thumb" alt="preview" /> : <div className="aa-thumb-placeholder">DOC</div>}
                                        <div className="aa-queue-info">
                                            <p className="aa-truncate">{f.file.name}</p>
                                            <div className="aa-queue-inputs">
                                                <input className="aa-input aa-input-sm" placeholder="Title" value={docMeta[i]?.title || ""} onChange={e => {
                                                    const newMeta = [...docMeta]; newMeta[i].title = e.target.value; setDocMeta(newMeta);
                                                }} />
                                                <input className="aa-input aa-input-sm" placeholder="Subtitle" value={docMeta[i]?.subtitle || ""} onChange={e => {
                                                    const newMeta = [...docMeta]; newMeta[i].subtitle = e.target.value; setDocMeta(newMeta);
                                                }} />
                                            </div>
                                            <div className="aa-progress-bar"><div className="aa-progress-fill" style={{ width: `${docMeta[i]?.progress || 0}%` }} /></div>
                                            <span className="aa-status-text">{docMeta[i]?.status}</span>
                                        </div>
                                    </div>
                                ))}
                                <button className="aa-btn-primary" onClick={handleUploadDocs} disabled={isUploadingDocs}>
                                    {isUploadingDocs ? "Uploading Data..." : "Confirm Uploads"}
                                </button>
                            </div>
                        )}
                    </div>


                    </div>
                </div>
            )}

            {activeTab === "library" && (
                <div className="aa-tab-panel">
                    <div className="aa-card">
                        <div className="aa-card-heading"><span className="aa-heading-icon"><ServiceIcon name="library" /></span><div><h2 className="aa-heading">PDF library</h2><p>Manage reusable documents by category.</p></div></div>
                        <p style={{ color: "#64748b", fontSize: "13px" }}>Ek baar category PDFs upload karein. Application banate waqt category select karne par ye documents automatically application ke saath link ho jayenge.</p>
                        <div className="aa-form-group">
                            <label className="aa-label">Create New Category</label>
                            <div className="aa-row-split">
                                <input className="aa-input" placeholder="e.g. Police Bharti" value={newCategoryName} onChange={e => setNewCategoryName(e.target.value)} />
                                <button type="button" className="aa-btn-primary" onClick={createPdfCategory} disabled={isSavingLibrary}>Create Category</button>
                            </div>
                        </div>
                        <div className="aa-form-group">
                            <label className="aa-label">Select Category for PDF Upload</label>
                            <select className="aa-select" value={libraryCategoryId} onChange={e => setLibraryCategoryId(e.target.value)}>
                                <option value="">Select category</option>
                                {pdfCategories.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
                            </select>
                        </div>
                        <div className="aa-form-group">
                            <label className="aa-label">Document Type</label>
                            <select className="aa-select" value={libraryDocType} onChange={e => setLibraryDocType(e.target.value)}>
                                <option value="omr">OMR Sheet</option>
                                <option value="question-paper">Previous Year Question Paper</option>
                                <option value="answer-key">Answer Key</option>
                                <option value="study-material">Study Material</option>
                                <option value="other">Other</option>
                            </select>
                        </div>
                        <div className="aa-form-group">
                            <label className="aa-label">Upload PDF Files</label>
                            <input key={`library-${fileInputVersion}`} className="aa-file-input" type="file" accept="application/pdf,.pdf" multiple onChange={e => setLibraryPdfFiles(Array.from(e.target.files || []))} />
                            {libraryPdfFiles.length > 0 && <small>{libraryPdfFiles.length} PDF(s) selected</small>}
                        </div>
                        <button type="button" className="aa-btn-primary" onClick={uploadCategoryPdfs} disabled={isSavingLibrary}>{isSavingLibrary ? "Uploading..." : "Upload PDFs to Category"}</button>
                        <div className="aa-list" style={{ marginTop: 20 }}>
                            {pdfCategories.map(category => (
                                <div className="aa-list-item" key={category.id}>
                                    <strong>{category.name}</strong>
                                    <div style={{ marginTop: 8 }}>
                                        {(category.documents || []).map((item, index) => {
                                            const isEditing = editingLibraryDoc?.categoryId === category.id && editingLibraryDoc?.documentId === item.id;
                                            return (
                                                <div key={item.id || index} style={{ padding: "10px 0", borderTop: "1px solid #e2e8f0", fontSize: 13 }}>
                                                    {isEditing ? (
                                                        <div style={{ display: "grid", gap: 8 }}>
                                                            <input className="aa-input" value={libraryDocDraft.title} onChange={e => setLibraryDocDraft(prev => ({ ...prev, title: e.target.value }))} placeholder="Document name" />
                                                            <select className="aa-select" value={libraryDocDraft.type} onChange={e => setLibraryDocDraft(prev => ({ ...prev, type: e.target.value }))}>
                                                                <option value="omr">OMR Sheet</option>
                                                                <option value="question-paper">Previous Year Question Paper</option>
                                                                <option value="answer-key">Answer Key</option>
                                                                <option value="study-material">Study Material</option>
                                                                <option value="other">Other</option>
                                                            </select>
                                                            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                                                                <button type="button" className="aa-btn-primary" onClick={saveLibraryDocument} disabled={isSavingLibrary}>{isSavingLibrary ? "Saving..." : "Save Changes"}</button>
                                                                <button type="button" className="aa-btn-secondary" onClick={() => setEditingLibraryDoc(null)} disabled={isSavingLibrary}>Cancel</button>
                                                            </div>
                                                        </div>
                                                    ) : (
                                                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                                                            <div style={{ minWidth: 0 }}>
                                                                <div style={{ fontWeight: 600 }}>{item.title}</div>
                                                                <small style={{ color: "#64748b" }}>{String(item.type || "other").replace(/-/g, " ")}</small>
                                                                {item.url && <div><a href={item.url} target="_blank" rel="noreferrer">View / Download PDF</a></div>}
                                                            </div>
                                                            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                                                                <button type="button" className="aa-btn-secondary" onClick={() => startEditLibraryDocument(category, item)} disabled={isSavingLibrary}>Edit</button>
                                                                <button type="button" className="aa-btn-secondary" onClick={() => deleteLibraryDocument(category, item)} disabled={isSavingLibrary}>Delete</button>
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })}
                                        {!(category.documents || []).length && <small style={{ color: "#64748b" }}>No PDFs in this category yet.</small>}
                                    </div>
                                </div>
                            ))}
                            {!pdfCategories.length && <div className="aa-empty">No categories created yet.</div>}
                        </div>
                    </div>
                </div>
            )}

            {activeTab === "saved" && (
                <div className="aa-tab-panel aa-single-panel">
                    <div className="aa-card aa-single-card">
                        <div className="aa-card-heading"><span className="aa-heading-icon"><ServiceIcon name="folder" /></span><div><h2 className="aa-heading">Saved documents</h2><p>View, download or delete uploaded files.</p></div></div>
                    {/* User Documents Grid */}
                    <div className="aa-card">
                        <h2 className="aa-heading">Saved Documents</h2>
                        <div className="aa-search aa-doc-search"><ServiceIcon name="search" /><input type="search" aria-label="Search saved documents" placeholder="Search by file name or title" value={documentSearch} onChange={e => setDocumentSearch(e.target.value)} /></div>
                        {!shownDocuments.length && <div className="aa-empty"><ServiceIcon name="folder" /><strong>{savedDocuments.length ? "No matching documents" : "No documents saved"}</strong><span>{savedDocuments.length ? "Try a different file name." : "Upload files to start building this user's document vault."}</span></div>}

                        <div className="aa-doc-grid">
                            {shownDocuments.map(({ d, i }) => (
                                <div key={i} className="aa-doc-card">
                                    <button type="button" className="aa-doc-visual" onClick={() => { setZoom(1); setPreviewIndex(i); }} aria-label={`Preview ${d.title || d.name || "document"}`}>
                                        {String(d.type || "").includes("image") ? <img src={d.url} alt={d.title || d.name || "Document"} loading="lazy" /> : <span className="aa-doc-pdf"><ServiceIcon name="file" /><strong>{d.type === "application/pdf" ? "PDF" : "FILE"}</strong></span>}
                                    </button>
                                    <div className="aa-doc-details">
                                        <span className="aa-doc-title" title={d.title || d.name}>{d.title || d.name}</span>
                                        {d.subtitle && <span className="aa-doc-sub">{d.subtitle}</span>}
                                        <div className="aa-doc-footer">
                                            <div className="aa-doc-meta-info">
                                                <span className="aa-doc-size">{d.size}</span>
                                                <span className="aa-doc-type">
                                                    {d.type ? d.type.split('/').pop().toUpperCase() : 'FILE'}
                                                </span>
                                            </div>
                                            <div className="aa-doc-btns">
                                                <a href={d.url} download className="aa-btn-icon-blue" title="Download" aria-label="Download document"><ServiceIcon name="download" /></a>
                                                <button type="button" className="aa-btn-icon-red" onClick={() => handleDeleteDoc(i)} title="Delete" aria-label="Delete document"><ServiceIcon name="trash" /></button>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    </div>
                </div>
            )}

            {/* --- MEDIA VIEWER MODAL --- */}
            {previewOpen && (
                <dialog ref={previewDialogRef} className="aa-modal" aria-label="Document preview" onCancel={e => { e.preventDefault(); closePreview(); }}>
                    <div className="aa-modal-header">
                        <div className="aa-preview-title"><strong>{savedDocuments[previewIndex].title || savedDocuments[previewIndex].name || "Document"}</strong><small>{previewIndex + 1} / {savedDocuments.length}</small></div>
                        {String(savedDocuments[previewIndex].type || "").includes("image") && <div className="aa-zoom-tools">
                            <button type="button" aria-label="Zoom out" onClick={() => setZoom(z => Math.max(1, z - 0.25))}>−</button>
                            <span className="aa-zoom-level">{Math.round(zoom * 100)}%</span>
                            <button type="button" aria-label="Zoom in" onClick={() => setZoom(z => Math.min(4, z + 0.25))}>+</button>
                        </div>}
                        <button type="button" className="aa-modal-close" aria-label="Close preview" onClick={closePreview}><ServiceIcon name="close" /></button>
                    </div>
                    <div className="aa-viewer">
                        {String(savedDocuments[previewIndex].type || "").includes("image") ? (
                            <img src={savedDocuments[previewIndex].url} style={{ width: `${zoom * 100}%`, maxWidth: zoom === 1 ? "100%" : "none", maxHeight: zoom === 1 ? "100%" : "none" }} alt="Document preview" />
                        ) : (
                            <iframe src={savedDocuments[previewIndex].url} title="Document preview" />
                        )}
                    </div>
                    <div className="aa-preview-footer">
                        <button type="button" className="aa-btn-secondary" disabled={savedDocuments.length < 2} onClick={() => { setZoom(1); setPreviewIndex((previewIndex - 1 + savedDocuments.length) % savedDocuments.length); }}>‹ Previous</button>
                        <a href={savedDocuments[previewIndex].url} download className="aa-btn-secondary"><ServiceIcon name="download" /> Download</a>
                        <button type="button" className="aa-btn-secondary" disabled={savedDocuments.length < 2} onClick={() => { setZoom(1); setPreviewIndex((previewIndex + 1) % savedDocuments.length); }}>Next ›</button>
                    </div>
                </dialog>
            )}

            {/* Exact OnlineWalaa invoice template used for both preview and PDF export */}
            <div className="aa-print-only">
                {invoiceData && (
                    <div ref={invoiceElementRef} className="exact-invoice-container" style={{ marginTop: "-90px" }}>
                        <div className="top-wave-container">
                            <svg viewBox="0 0 500 250" className="top-svg" preserveAspectRatio="none">
                                <path d="M 500 0 L 150 0 C 150 150, 300 220, 500 120 Z" fill="#f59e0b" />
                                <path d="M 500 0 L 220 0 C 220 120, 350 160, 500 80 Z" fill="#1a73e8" />
                            </svg>
                            <div className="title-inside-wave"><h1>INVOICE</h1></div>
                        </div>

                        <div className="invoice-header-exact">
                            <div className="left-head">
                                <div className="exact-logo-design">
                                    <h2>ऑनलाइन<span>वाला</span></h2>
                                    <p className="tag-gray">सर्व ऑनलाइन कामे, एकाच ठिकाणी</p>
                                    <p className="tag-orange">फास्ट, अचूक, विश्वासार्ह</p>
                                    <p className="site-url">onlinewalaa.<span>com</span></p>
                                </div>
                                <div className="bill-to-box">
                                    <p className="sub-label">ग्राहकाचे नाव:</p>
                                    <h3 className="client-name">{invoiceData.invoiceCustomerName || "Customer"}</h3>
                                </div>
                            </div>
                            <div className="right-head">
                                <table className="meta-table" style={{ marginTop: "9px" }}>
                                    <tbody>
                                        <tr>
                                            <td className="meta-label">INVOICE क्र. :</td>
                                            <td className="meta-value">#{invoiceData.invoiceNumber || `INV-${String(new Date(invoiceData.date || Date.now()).getTime()).slice(-6)}`}</td>
                                        </tr>
                                        <tr>
                                            <td className="meta-label">दिनांक :</td>
                                            <td className="meta-value">{formatInvoiceDate(invoiceData.date).split(",")[0]}</td>
                                        </tr>
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        <div className="exact-table-wrapper">
                            <table className="exact-table">
                                <thead>
                                    <tr>
                                        <th className="th-left">क्र.</th>
                                        <th className="text-left">तपशील</th>
                                        <th className="text-center">सरकारी फी</th>
                                        <th className="text-center">सेवा शुल्क</th>
                                        <th className="th-right text-center">एकूण</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    <tr>
                                        <td className="text-center">१</td>
                                        <td className="text-left"><strong>{invoiceData.name}</strong></td>
                                        <td className="text-center">₹{invoiceData.govtFee || 0}</td>
                                        <td className="text-center">₹{invoiceData.serviceCharge || 0}</td>
                                        <td className="text-center">₹{Number(invoiceData.govtFee || 0) + Number(invoiceData.serviceCharge || 0)}</td>
                                    </tr>
                                    {invoiceData.extraServices?.map((service, index) => (
                                        <tr key={index}>
                                            <td className="text-center">{index + 2}</td>
                                            <td className="text-left">{service.name}</td>
                                            <td className="text-center">₹{service.govtFee || 0}</td>
                                            <td className="text-center">₹{service.serviceCharge || 0}</td>
                                            <td className="text-center">₹{Number(service.govtFee || 0) + Number(service.serviceCharge || 0)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        <div className="exact-bottom-grid">
                            <div className="notes-col">
                                <p className="col-title">विशेष नोंद :</p>
                                <p className="col-desc">{invoiceData.note || "कोणतीही विशेष नोंद नाही."}</p>
                                <div className="status-indicator">
                                    स्थिती: <strong style={{ color: invoiceData.paid ? "#15803d" : "#f59e0b" }}>
                                        {invoiceData.paid ? "जमा" : "प्रलंबित"}
                                    </strong>
                                </div>
                            </div>
                            <div className="totals-col">
                                <div className="tot-row">
                                    <span>एकूण</span>
                                    <span>₹{Number(invoiceData.subtotal ?? invoiceData.total ?? 0).toFixed(2)}</span>
                                </div>
                                <div className="tot-row">
                                    <span>सूट</span>
                                    <span>{Number(invoiceData.discountAmount || 0) > 0 ? `- ₹${Number(invoiceData.discountAmount).toFixed(2)}` : "₹0"}</span>
                                </div>
                                <div className="grand-tot-pill">
                                    <span className="pill-badge">एकूण रक्कम</span>
                                    <span className="pill-amount">₹{Number(invoiceData.total || 0).toFixed(2)}</span>
                                </div>
                            </div>
                        </div>

                        <div className="thank-you-section">
                            <h3 className="thank-you-title">धन्यवाद! (Thank You)</h3>
                            <p className="visit-again-text">
                                आमच्या सेवांचा लाभ घेतल्याबद्दल आभारी आहोत.<br />
                                कृपया पुन्हा भेट द्या!
                            </p>
                        </div>

                        <div className="exact-footer-sig">
                            <div className="query-box">
                                <p className="col-title">कोणत्याही प्रश्नासाठी :</p>
                                <p className="col-desc">वेबसाइट: www.onlinewalaa.com<br /></p>
                                <p className="col-desc">ई-मेल: support@onlinewalaa.com<br />मोबाईल: +91 9185 262428</p>
                                <p className="no-sig-text">हे संगणकीकृत INVOICE आहे, यावर स्वाक्षरीची गरज नाही.</p>
                            </div>
                            <div className="spin-win-banner-horizontal">
                                <div className="banner-text-content">
                                    <span className="banner-title">🎉 स्पिन करा आणि जिंका!</span>
                                    <p className="banner-desc">कोणत्याही फॉर्मवर <strong>10% सूट</strong> किंवा इतर आकर्षक बक्षिसे जिंका.</p>
                                    <span className="banner-link">onlinewalaa.com/spin</span>
                                </div>
                                <svg viewBox="0 0 100 110" className="banner-illustration-wheel" preserveAspectRatio="xMidYMid meet">
                                    <path d="M 30 95 L 70 95 L 80 110 L 20 110 Z" fill="#0f172a" />
                                    <path d="M 45 70 L 55 70 L 60 95 L 40 95 Z" fill="#1e293b" />
                                    <circle cx="50" cy="45" r="42" fill="#0f172a" />
                                    <g transform="translate(50, 45)">
                                        <path d="M 0 0 L 0 -38 A 38 38 0 0 1 32.9 -19 Z" fill="#ef4444" />
                                        <path d="M 0 0 L 32.9 -19 A 38 38 0 0 1 32.9 19 Z" fill="#f59e0b" />
                                        <path d="M 0 0 L 32.9 19 A 38 38 0 0 1 0 38 Z" fill="#10b981" />
                                        <path d="M 0 0 L 0 38 A 38 38 0 0 1 -32.9 19 Z" fill="#3b82f6" />
                                        <path d="M 0 0 L -32.9 19 A 38 38 0 0 1 -32.9 -19 Z" fill="#8b5cf6" />
                                        <path d="M 0 0 L -32.9 -19 A 38 38 0 0 1 0 -38 Z" fill="#eab308" />
                                    </g>
                                    <circle cx="50" cy="45" r="10" fill="#ffffff" />
                                    <circle cx="50" cy="45" r="4" fill="#0f172a" />
                                    <path d="M 43 5 L 57 5 L 50 16 Z" fill="#fcd34d" stroke="#b45309" strokeWidth="1" />
                                    <circle cx="50" cy="4" r="3" fill="#fcd34d" />
                                    <circle cx="50" cy="6" r="1.5" fill="#fde047" />
                                    <circle cx="89" cy="45" r="1.5" fill="#fde047" />
                                    <circle cx="50" cy="84" r="1.5" fill="#fde047" />
                                    <circle cx="11" cy="45" r="1.5" fill="#fde047" />
                                    <circle cx="77" cy="18" r="1.5" fill="#fde047" />
                                    <circle cx="77" cy="72" r="1.5" fill="#fde047" />
                                    <circle cx="23" cy="18" r="1.5" fill="#fde047" />
                                    <circle cx="23" cy="72" r="1.5" fill="#fde047" />
                                </svg>
                            </div>
                        </div>

                        <div className="bottom-wave-container">
                            <svg viewBox="0 0 800 150" className="bottom-svg" preserveAspectRatio="none">
                                <path d="M 0 100 C 150 150, 350 20, 550 120 C 650 150, 800 80, 800 80 L 800 150 L 0 150 Z" fill="#f59e0b" />
                                <path d="M 0 130 C 250 180, 450 60, 800 140 L 800 150 L 0 150 Z" fill="#1a73e8" />
                            </svg>
                        </div>
                    </div>
                )}
            </div>

        </div>
    );
}