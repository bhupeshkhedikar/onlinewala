import { useId, useRef, useState } from "react";
import "./firebase";
import { getFunctions, httpsCallable } from "firebase/functions";
import "./AddUser.css";

const INITIAL_FORM = { name: "", mobile: "", email: "", gender: "male", role: "user" };

function AddUserIcon({ name }) {
  const paths = {
    user: "M20 21v-2a5 5 0 0 0-5-5H9a5 5 0 0 0-5 5v2 M12 10a4 4 0 1 0 0-8 4 4 0 0 0 0 8",
    phone: "M7 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2 M10 18h4",
    email: "M3 5h18v14H3z M3 6l9 7 9-7",
    shield: "M12 3l8 3v6c0 4-3 7-8 9-5-2-8-5-8-9V6z M9 12l2 2 4-4",
    plus: "M15 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M19 8v6 M16 11h6"
  };
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name] || paths.user} /></svg>;
}

export default function AddUser({ onSuccess }) {
  const [form, setForm] = useState(INITIAL_FORM);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const submitLock = useRef(false);
  const fieldId = useId();

  function handleChange(field, value) {
    setForm(prev => ({ ...prev, [field]: value }));
    setErrors(prev => ({ ...prev, [field]: "" }));
    setServerError("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitLock.current) return;

    const cleanName = form.name.trim();
    const cleanMobile = form.mobile.replace(/\D/g, "").trim();
    const cleanEmail = form.email.trim().toLowerCase();
    const validation = {};

    if (!cleanName) validation.name = "Please enter the full name.";
    if (!/^[0-9]{10}$/.test(cleanMobile)) validation.mobile = "Enter a valid 10-digit mobile number.";
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      validation.email = "Enter a valid email address.";
    }

    setErrors(validation);
    setServerError("");
    if (Object.keys(validation).length) {
      const firstField = Object.keys(validation)[0];
      document.getElementById(fieldId + "-" + firstField)?.focus();
      return;
    }

    submitLock.current = true;
    setLoading(true);
    let result;
    try {
      const functions = getFunctions(undefined, "asia-south1");
      const createAdminUser = httpsCallable(functions, "createAdminUser");
      result = await createAdminUser({
        name: cleanName,
        mobile: cleanMobile,
        email: cleanEmail,
        gender: form.gender,
        role: form.role
      });
    } catch (err) {
      console.error("Admin Create User Error:", err);
      let message = err.message || "Unable to create user. Please try again.";
      if (err.code === "functions/already-exists") {
        message = "This mobile number or email is already registered.";
      } else if (err.code === "functions/permission-denied") {
        message = "Only an authorized admin can create users.";
      }
      setServerError(message);
      return;
    } finally {
      submitLock.current = false;
      setLoading(false);
    }

    const referralCode = result?.data?.referralCode;
    alert("User created successfully." + (referralCode ? "\n\nReferral code: " + referralCode : ""));
    setForm(INITIAL_FORM);
    if (onSuccess) onSuccess();
  }

  const errorProps = field => ({
    "aria-invalid": Boolean(errors[field]),
    "aria-describedby": errors[field] ? fieldId + "-" + field + "-error" : undefined
  });
  const fieldError = field => errors[field] && (
    <span className="owau-field-error" id={fieldId + "-" + field + "-error"} role="alert">{errors[field]}</span>
  );

  return (
    <form className="addUser owau" onSubmit={handleSubmit} noValidate aria-busy={loading}>
      <div className="owau-intro">
        <span className="owau-intro-icon"><AddUserIcon name="plus" /></span>
        <p>Enter the user's contact details and assign their account role.</p>
      </div>

      {serverError && <div className="owau-alert" role="alert">{serverError}</div>}

      <fieldset className="owau-fields" disabled={loading}>
        <div className="owau-field">
          <label htmlFor={fieldId + "-name"}>Full name <span className="owau-required">*</span></label>
          <div className="owau-input-shell">
            <AddUserIcon name="user" />
            <input id={fieldId + "-name"} type="text" autoComplete="name" placeholder="e.g. Rahul Patil" value={form.name} onChange={e => handleChange("name", e.target.value)} required {...errorProps("name")} />
          </div>
          {fieldError("name")}
        </div>

        <div className="owau-field">
          <label htmlFor={fieldId + "-mobile"}>Mobile number <span className="owau-required">*</span></label>
          <div className="owau-input-shell">
            <AddUserIcon name="phone" />
            <span className="owau-prefix" aria-hidden="true">+91</span>
            <input id={fieldId + "-mobile"} type="tel" inputMode="numeric" autoComplete="tel-national" maxLength={10} placeholder="10-digit number" value={form.mobile} onChange={e => handleChange("mobile", e.target.value.replace(/\D/g, ""))} required {...errorProps("mobile")} />
          </div>
          {fieldError("mobile")}
        </div>

        <div className="owau-field">
          <label htmlFor={fieldId + "-email"}>Email address <span className="owau-optional">Optional</span></label>
          <div className="owau-input-shell">
            <AddUserIcon name="email" />
            <input id={fieldId + "-email"} type="email" autoComplete="email" placeholder="name@example.com" value={form.email} onChange={e => handleChange("email", e.target.value)} {...errorProps("email")} />
          </div>
          {fieldError("email")}
        </div>

        <div className="owau-row">
          <div className="owau-field">
            <label htmlFor={fieldId + "-gender"}>Gender</label>
            <select id={fieldId + "-gender"} value={form.gender} onChange={e => handleChange("gender", e.target.value)}>
              <option value="male">Male</option>
              <option value="female">Female</option>
            </select>
          </div>

          <div className="owau-field">
            <label htmlFor={fieldId + "-role"}>Account role</label>
            <select id={fieldId + "-role"} value={form.role} onChange={e => handleChange("role", e.target.value)}>
              <option value="user">Customer / User</option>
              <option value="staff">Staff / Desk Operator</option>
              <option value="technician">IT / Hardware Support</option>
              <option value="admin">Manager / Admin</option>
            </select>
          </div>
        </div>

        {form.role === "admin" && <div className="owau-role-note"><AddUserIcon name="shield" /><span>Admin access grants elevated permissions. Verify this role before creating the account.</span></div>}

        <button type="submit" className="owau-submit" disabled={loading}>
          {loading ? <span className="owau-spinner" aria-hidden="true" /> : <AddUserIcon name="plus" />}
          {loading ? "Creating user…" : "Create user"}
        </button>
      </fieldset>
    </form>
  );
}
