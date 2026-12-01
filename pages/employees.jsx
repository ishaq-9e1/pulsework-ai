import { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Link } from "react-router-dom";
import axios from "axios";
import { RefreshCw } from "lucide-react";
import api from "../config/api";
import { Card } from "../src/components/ui/Card";
import { Input } from "../src/components/ui/Input";
import { Label } from "../src/components/ui/Label";
import { Button } from "../src/components/ui/Button";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "../src/components/ui/Table";
import ConfirmDialog from "../src/components/ui/ConfirmDialog";

function errorMessage(error, fallback) {
  return (
    error.response?.data?.message || error.response?.data?.error || fallback
  );
}

export default function Employee() {
  const [employees, setEmployees] = useState([]);
  const [editId, setEditId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pendingDelete, setPendingDelete] = useState(null);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    defaultValues: { name: "", email: "" },
  });

  const fetchEmployees = useCallback(async (signal) => {
    try {
      const response = await api.get("/employees", { signal });
      if (signal?.aborted) return;
      if (!Array.isArray(response.data))
        throw new Error("Invalid employee response");
      setEmployees(response.data);
      setLoadError("");
    } catch (requestError) {
      if (!axios.isCancel(requestError) && !signal?.aborted)
        setLoadError(
          errorMessage(
            requestError,
            "Unable to load employees. Check that your backend is running and try again.",
          ),
        );
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    Promise.resolve().then(() => {
      if (!controller.signal.aborted) return fetchEmployees(controller.signal);
    });
    return () => controller.abort();
  }, [fetchEmployees]);

  function resetForm() {
    reset({ name: "", email: "" });
    setEditId(null);
    setError("");
  }

  function editEmployee(employee) {
    reset({ name: employee.name, email: employee.email });
    setEditId(employee._id);
    setError("");
    setNotice("");
  }

  async function refreshEmployees() {
    setLoading(true);
    await fetchEmployees();
  }

  async function addEmployee(data) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await api.post("/employees", data);
      resetForm();
      setNotice("Employee added successfully.");
      await refreshEmployees();
    } catch (requestError) {
      setError(
        errorMessage(requestError, "Error adding employee. Please try again."),
      );
    } finally {
      setBusy(false);
    }
  }

  async function updateEmployee(data) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await api.put("/employees/" + editId, data);
      resetForm();
      setNotice("Employee updated successfully.");
      await refreshEmployees();
    } catch (requestError) {
      setError(
        errorMessage(
          requestError,
          "Error updating employee. Please try again.",
        ),
      );
    } finally {
      setBusy(false);
    }
  }

  async function deleteEmployee(id) {
    setPendingDelete(null);
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await api.delete("/employees/" + id);
      if (editId === id) resetForm();
      setNotice("Employee deleted successfully.");
      await refreshEmployees();
    } catch (requestError) {
      setError(
        errorMessage(
          requestError,
          "Error deleting employee. Please try again.",
        ),
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Link className="back-link" to="/team">
        Back to team
      </Link>
      <div className="page-heading">
        <div>
          <p className="page-kicker">EMPLOYEE MANAGEMENT</p>
          <h1>Employees</h1>
          <p>
            Add contacts, update details and keep your employee records up to
            date.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          disabled={busy || loading}
          onClick={refreshEmployees}
        >
          <RefreshCw />
          Refresh
        </Button>
      </div>
      {loadError && (
        <div
          role="alert"
          className="error-message flex flex-wrap items-center justify-between gap-3"
        >
          <span>{loadError}</span>
          <Button
            size="sm"
            variant="outline"
            disabled={busy || loading}
            onClick={refreshEmployees}
          >
            Retry
          </Button>
        </div>
      )}
      {error && (
        <p role="alert" className="error-message">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="success-message">
          {notice}
        </p>
      )}
      <Card className="gap-0 p-6 form-card employee-form">
        <h2>{editId ? "Update Employee" : "Add Employee"}</h2>
        <form
          noValidate
          onSubmit={handleSubmit(editId ? updateEmployee : addEmployee)}
        >
          <fieldset disabled={busy || loading} className="min-w-0">
            <div className="form-grid grid gap-5 md:grid-cols-2">
              <div className="form-field">
                <Label htmlFor="employeeName">Name</Label>
                <Input
                  id="employeeName"
                  autoComplete="name"
                  placeholder="Enter employee name"
                  {...register("name", {
                    required: "Employee name is required.",
                    validate: (value) =>
                      value.trim().length >= 2 || "Use at least 2 characters.",
                    setValueAs: (value) => value.trim(),
                  })}
                  aria-invalid={!!errors.name}
                  aria-describedby={
                    errors.name ? "employeeName-error" : undefined
                  }
                />
                {errors.name && (
                  <p id="employeeName-error" className="field-error">
                    {errors.name.message}
                  </p>
                )}
              </div>
              <div className="form-field">
                <Label htmlFor="employeeEmail">Email</Label>
                <Input
                  id="employeeEmail"
                  type="email"
                  autoComplete="email"
                  placeholder="Enter employee email"
                  {...register("email", {
                    required: "Employee email is required.",
                    pattern: {
                      value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                      message: "Enter a valid email.",
                    },
                    setValueAs: (value) => value.trim(),
                  })}
                  aria-invalid={!!errors.email}
                  aria-describedby={
                    errors.email ? "employeeEmail-error" : undefined
                  }
                />
                {errors.email && (
                  <p id="employeeEmail-error" className="field-error">
                    {errors.email.message}
                  </p>
                )}
              </div>
            </div>
            <div className="form-actions">
              {editId && (
                <Button variant="outline" onClick={resetForm}>
                  Cancel
                </Button>
              )}
              <Button type="submit">
                {busy
                  ? "Saving..."
                  : editId
                    ? "Update Employee"
                    : "Add Employee"}
              </Button>
            </div>
          </fieldset>
        </form>
      </Card>
      <Card className="gap-0 py-0">
        <div className="section-heading">
          <h2>Employee List</h2>
          <span className="text-xs text-muted-foreground">
            {employees.length} records
          </span>
        </div>
        {loading ? (
          <p role="status" className="empty-state">
            Loading employees...
          </p>
        ) : loadError && !employees.length ? (
          <div className="empty-state">
            <h3>Employee records are unavailable</h3>
            <p>Retry once your backend is available.</p>
          </div>
        ) : (
          <Table className="min-w-[560px]">
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {employees.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={3}
                    className="py-12 text-center text-muted-foreground"
                  >
                    No employees found
                  </TableCell>
                </TableRow>
              ) : (
                employees.map((employee) => (
                  <TableRow key={employee._id}>
                    <TableCell className="font-medium">
                      {employee.name}
                    </TableCell>
                    <TableCell>{employee.email}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={busy}
                          onClick={() => editEmployee(employee)}
                        >
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-destructive hover:text-destructive"
                          disabled={busy}
                          onClick={() => setPendingDelete(employee)}
                        >
                          Delete
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        )}
      </Card>
      {pendingDelete && (
        <ConfirmDialog
          title="Delete employee?"
          message={
            "Remove " + pendingDelete.name + " from your employee records?"
          }
          onConfirm={() => deleteEmployee(pendingDelete._id)}
          onCancel={() => setPendingDelete(null)}
        />
      )}
    </>
  );
}
