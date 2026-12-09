import { useState } from "react";
import { db } from "./firebase";
import { getFunctions, httpsCallable } from "firebase/functions";
import {
  getDocs,
  collection,
  query,
  where
} from "firebase/firestore";
import "./AddUser.css";

export default function AddUser({ onSuccess }) {
  const [form, setForm] = useState({
    name: "",
    mobile: "",
    email: "",
    gender: "male",
    role: "user"
  });

  const [loading, setLoading] = useState(false);

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const generateReferralCode = () => {
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    let code = "OW";
    for (let i = 0; i < 6; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
  };

  const generateUniqueReferralCode = async () => {
    let code = "";
    let exists = true;
    let attempts = 0;

    while (exists && attempts < 10) {
      code = generateReferralCode();
      const referralQuery = query(
        collection(db, "users"),
        where("referralCode", "==", code)
      );
      const snapshot = await getDocs(referralQuery);
      exists = !snapshot.empty;
      attempts++;
    }

    if (exists) {
      throw new Error("Unable to generate referral code. Please try again.");
    }
    return code;
  };

  const handleSubmit = async () => {
    const cleanName = form.name.trim();
    const cleanMobile = form.mobile.replace(/\D/g, "").trim();
    const cleanEmail = form.email.trim().toLowerCase();

    if (!cleanName) {
      alert("Please enter full name");
      return;
    }

    if (!/^[0-9]{10}$/.test(cleanMobile)) {
      alert("Please enter valid 10 digit mobile number");
      return;
    }

    if (
      cleanEmail &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)
    ) {
      alert("Please enter a valid email address");
      return;
    }

    try {
      setLoading(true);

      // Keep the callable region in sync with the deployed Cloud Function.
      const functions = getFunctions(undefined, "asia-south1");
      const createAdminUser = httpsCallable(functions, "createAdminUser");

      const result = await createAdminUser({
        name: cleanName,
        mobile: cleanMobile,
        email: cleanEmail,
        gender: form.gender,
        role: form.role
      });

      alert(
        `User Created Successfully ✅\n\nReferral Code: ${result.data.referralCode}`
      );

      setForm({
        name: "",
        mobile: "",
        email: "",
        gender: "male",
        role: "user"
      });

      if (onSuccess) onSuccess();
    } catch (err) {
      console.error("Admin Create User Error:", err);

      let message = err.message || "Unable to create user.";
      if (err.code === "functions/already-exists") {
        message = "This mobile number or email is already registered.";
      } else if (err.code === "functions/permission-denied") {
        message = "Only an authorized admin can create users.";
      }

      alert(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="addUser">
      <h3>Create New User</h3>

      <input
        type="text"
        placeholder="Full Name"
        value={form.name}
        onChange={(e) => handleChange("name", e.target.value)}
      />

      <input
        type="tel"
        placeholder="Mobile Number"
        value={form.mobile}
        maxLength={10}
        inputMode="numeric"
        onChange={(e) =>
          handleChange("mobile", e.target.value.replace(/\D/g, ""))
        }
      />

      <input
        type="email"
        placeholder="Email Address (Optional)"
        value={form.email}
        onChange={(e) => handleChange("email", e.target.value)}
      />

      <select
        value={form.gender}
        onChange={(e) => handleChange("gender", e.target.value)}
      >
        <option value="male">Male</option>
        <option value="female">Female</option>
      </select>

      <select
        value={form.role}
        onChange={(e) => handleChange("role", e.target.value)}
      >
        <option value="user">Customer / User</option>
        <option value="staff">Staff / Desk Operator</option>
        <option value="technician">IT / Hardware Support</option>
        <option value="admin">Manager / Admin</option>
      </select>

      <button onClick={handleSubmit} disabled={loading}>
        {loading ? "Creating..." : "Create User"}
      </button>
    </div>
  );
}
