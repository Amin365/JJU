import React, { useMemo, useRef, useEffect } from "react";
import { Users, Save } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useParams, useLocation } from "react-router";
import api from "@/app/api/apislice";
import FormGenerator from "@/components/shared/Formgenerator";
import { buildMultipartFormData } from "@/components/shared/formutils";

const fetchMember = async (id) => (await api.get(`/members/${id}`)).data?.data;
const fetchRoles = async () => (await api.get("/roles")).data?.data ?? [];

const createMember = (formData, { onUploadProgress } = {}) =>
  api.post("/members", formData, { headers: { "Content-Type": "multipart/form-data" }, onUploadProgress }).then((r) => r.data?.data);

const updateMember = (id, formData, { onUploadProgress } = {}) =>
  api.put(`/members/${id}`, formData, { headers: { "Content-Type": "multipart/form-data" }, onUploadProgress }).then((r) => r.data?.data);

const mapDataToForm = (m) => ({
  first_name: m.first_name || "",
  middle_name: m.middle_name || "",
  last_name: m.last_name || "",
  phone: m.phone || "",
  email: m.email || "",
  gender: m.gender || "Male",
  region: m.region || "",
  join_date: m.join_date ? m.join_date.split?.("T")[0] : "",
  notes: m.notes || "",
  emergency_contact: m.emergency_contact || "",
  alt_phone: m.alt_phone || "",
  alt_email: m.alt_email || "",
  status: m.status || "Active",
  department: m.department || "",
  student_id: m.student_id || "",
  study_year: m.study_year ?? "",
  role: m.role?.id || m.role_id || m.role || "",
});

const buildPayload = (values) =>
  buildMultipartFormData(values, {
    fileFields: ["profile_picture"],
    transform: {
      join_date: (v) => (v ? new Date(v).toISOString() : undefined),
    },
  });

export default function MemberForm() {
  const location = useLocation();
  const { id } = useParams();
  const isDashboardRoute = location.pathname.startsWith("/dashboard");
  const canChooseRole = isDashboardRoute;

  // Roles for the dropdown — only needed on the dashboard (admin) flow.
  const { data: rolesData, isLoading: isLoadingRoles } = useQuery({
    queryKey: ["roles"],
    queryFn: fetchRoles,
    staleTime: 30_000,
  });
  const roleOptions = useMemo(
    () => (Array.isArray(rolesData) ? rolesData : []).map((r) => ({ value: r.id, label: r.role })),
    [rolesData]
  );
  const membersRoleOption = useMemo(
    () => roleOptions.find((r) => /member/i.test(String(r.label || ""))) || null,
    [roleOptions]
  );

  // Shares the react-query cache with FormGenerator's internal fetch (same
  // queryKey/id), so this doesn't cause an extra network request — it's
  // just here so we can preview the existing profile picture on edit.
  const { data: fetchedMember } = useQuery({
    queryKey: ["member", id],
    enabled: Boolean(id),
    queryFn: () => fetchMember(id),
    staleTime: 30_000,
  });

  // On public (non-dashboard) registration, everyone is a "Members" role —
  // there's no field for it, so default it in once roles have loaded.
  const formRef = useRef(null);
  useEffect(() => {
    if (canChooseRole || !membersRoleOption?.value) return;
    formRef.current?.setValue("role", String(membersRoleOption.value));
  }, [canChooseRole, membersRoleOption]);

  const steps = [
    {
      key: "personal",
      name: "Personal Info",
      icon: Users,
      fields: [
        { name: "first_name", label: "First Name", type: "text", validation: { required: "First Name is required." } },
        { name: "middle_name", label: "Middle Name", type: "text" },
        { name: "last_name", label: "Last Name", type: "text", validation: { required: "Last Name is required." } },
        {
          name: "gender", label: "Gender", type: "select",
          options: [{ value: "Male", label: "Male" }, { value: "Female", label: "Female" }],
          validation: { required: "Gender is required." },
        },
        {
          name: "email", label: "Email Address", type: "email",
          validation: { required: "Email is required.", pattern: { value: /^\S+@\S+$/i, message: "Invalid email address." } },
        },
        { name: "phone", label: "Phone Number", type: "tel" },
        { name: "region", label: "Region", type: "text" },
      ],
    },
    {
      key: "membership",
      name: "Membership & Education",
      icon: Save,
      fields: [
        { name: "join_date", label: "Join Date", type: "date", validation: { required: "Join Date is required." } },
        {
          name: "role", label: "Role", type: "select",
          options: roleOptions,
          disabled: () => isLoadingRoles,
          validation: { required: "Role is required." },
          visible: () => canChooseRole,
          helperText: isLoadingRoles ? "Loading roles..." : "Choose the member role (linked to Role collection).",
        },
        {
          name: "role_display", label: "Role", type: "readonly",
          value: membersRoleOption?.label || "Members",
          visible: () => !canChooseRole,
          helperText: "Public registration is always assigned to Members role.",
        },
        { name: "department", label: "Department", type: "text", helperText: "e.g. Computer Science, Literature" },
        {
          name: "student_id", label: "Student / Member ID", type: "text",
          dependsOn: ["study_year"],
          validation: (v) => ({ required: v.study_year ? "Student ID is required for enrolled students." : false }),
          helperText: "Institutional ID if applicable",
        },
        {
          name: "study_year", label: "Study Year", type: "select", colSpan: 2,
          options: [
            { value: "", label: "Not applicable" },
            { value: "1", label: "1st Year" },
            { value: "2", label: "2nd Year" },
            { value: "3", label: "3rd Year" },
            { value: "4", label: "4th Year" },
            { value: "5", label: "5th Year" },
          ],
          helperText: "Select academic year (if member is a student).",
        },
        { name: "notes", label: "Notes (optional)", type: "textarea", colSpan: 2 },
      ],
    },
    {
      key: "extras",
      name: "Extras",
      icon: Save,
      fields: [
        { name: "emergency_contact", label: "Emergency Contact", type: "text" },
        { name: "alt_phone", label: "Phone (alt)", type: "tel" },
        { name: "alt_email", label: "Email (alt)", type: "email" },
        {
          name: "status", label: "Member Status", type: "radio", colSpan: 2,
          options: [{ value: "Active", label: "Active" }, { value: "Inactive", label: "Inactive" }],
        },
        {
          name: "profile_picture", label: "Profile picture", type: "file", colSpan: 2,
          helperText: "Optional: upload a square image for best results.",
          previewFrom: () => fetchedMember?.profile_picture || fetchedMember?.Profile_picture,
        },
      ],
    },
  ];

  return (
    <FormGenerator
      mode="wizard"
      title="New Member Registration"
      editTitle="Update Member"
      description="Capture personal, membership and education details in a guided flow."
      backTo={isDashboardRoute ? "/dashboard/members" : "/"}
      queryKey="member"
      fetchOne={fetchMember}
      createFn={createMember}
      updateFn={updateMember}
      mapDataToForm={mapDataToForm}
      buildPayload={buildPayload}
      successRedirect={isDashboardRoute ? "/dashboard/members" : "/"}
      successMessage={(data, wasEdit) =>
        wasEdit ? "Member updated successfully." : `Member "${data?.first_name || ""} ${data?.last_name || ""}" created successfully.`
      }
      steps={steps}
      persistDraft="member-registration"
      confirmSubmit={(values, { isEditMode }) => (isEditMode && values.status === "Inactive" ? "Mark this member as Inactive?" : false)}
      onReady={(form) => {
        formRef.current = form;
      }}
    />
  );
}