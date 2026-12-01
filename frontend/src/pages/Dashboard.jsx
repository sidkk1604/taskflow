
import { useEffect, useMemo, useState } from "react";
import {
  CheckSquare,
  LayoutDashboard,
  ListTodo,
  Plus,
  Search,
  LogOut,
  Trash2,
  Pencil,
  CheckCircle2,
  Clock3,
  CircleDashed,
  X,
} from "lucide-react";

import { api } from "../services/api";
import { useAuth } from "../context/AuthContext";

const statuses = ["Todo", "In Progress", "Completed"];

export default function Dashboard() {
  const { user, logout } = useAuth();

  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("All");
  const [search, setSearch] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState("Todo");
  const [saving, setSaving] = useState(false);

  const loadTasks = async () => {
    setLoading(true);
    setError("");

    try {
      const response = await api.get("/tasks");
      setTasks(response.data);
    } catch (err) {
      setError(err.response?.data?.detail || "Could not load tasks.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTasks();
  }, []);

  const stats = useMemo(() => ({
    total: tasks.length,
    completed: tasks.filter((task) => task.status === "Completed").length,
    progress: tasks.filter((task) => task.status === "In Progress").length,
    todo: tasks.filter((task) => task.status === "Todo").length,
  }), [tasks]);

  const filteredTasks = useMemo(() => {
    return tasks.filter((task) => {
      const matchesFilter = filter === "All" || task.status === filter;
      const matchesSearch =
        task.title.toLowerCase().includes(search.toLowerCase()) ||
        (task.description || "").toLowerCase().includes(search.toLowerCase());

      return matchesFilter && matchesSearch;
    });
  }, [tasks, filter, search]);

  const resetForm = () => {
    setTitle("");
    setDescription("");
    setStatus("Todo");
    setEditingId(null);
    setShowForm(false);
  };

  const openCreateForm = () => {
    resetForm();
    setShowForm(true);
  };

  const openEditForm = (task) => {
    setEditingId(task.id);
    setTitle(task.title);
    setDescription(task.description || "");
    setStatus(task.status);
    setShowForm(true);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");

    const taskData = { title, description, status };

    try {
      if (editingId) {
        await api.put(`/tasks/${editingId}`, taskData);
      } else {
        await api.post("/tasks", taskData);
      }

      resetForm();
      await loadTasks();
    } catch (err) {
      setError(err.response?.data?.detail || "Could not save task.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (taskId) => {
    if (!window.confirm("Are you sure you want to delete this task?")) {
      return;
    }

    try {
      await api.delete(`/tasks/${taskId}`);
      setTasks((current) => current.filter((task) => task.id !== taskId));
    } catch (err) {
      setError(err.response?.data?.detail || "Could not delete task.");
    }
  };

  const handleStatusChange = async (task, newStatus) => {
    try {
      await api.put(`/tasks/${task.id}`, {
        title: task.title,
        description: task.description || "",
        status: newStatus,
      });

      await loadTasks();
    } catch (err) {
      setError(err.response?.data?.detail || "Could not update task status.");
    }
  };

  const statusClass = (value) => {
    if (value === "Completed") return "completed";
    if (value === "In Progress") return "in-progress";
    return "todo";
  };

  return (
    <div className="dashboard-layout">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <CheckSquare size={29} />
          <span>TaskFlow</span>
        </div>

        <p className="sidebar-label">WORKSPACE</p>

        <div className="sidebar-link active">
          <LayoutDashboard size={19} />
          <span>Dashboard</span>
        </div>

        <div className="sidebar-link">
          <ListTodo size={19} />
          <span>My Tasks</span>
        </div>

        <div className="sidebar-bottom">
          <div className="user-card">
            <div className="user-avatar">
              {(user?.name || "U").charAt(0).toUpperCase()}
            </div>
            <div className="user-info">
              <strong>{user?.name || "User"}</strong>
              <span>{user?.email || ""}</span>
            </div>
          </div>

          <button className="logout-btn" onClick={logout}>
            <LogOut size={18} />
            Logout
          </button>
        </div>
      </aside>

      <main className="dashboard-main">
        <header className="dashboard-header">
          <div>
            <p className="eyebrow">WORKSPACE OVERVIEW</p>
            <h1>Dashboard</h1>
            <p className="header-subtitle">
              Here's what's happening with your tasks today.
            </p>
          </div>

          <button className="add-task-btn" onClick={openCreateForm}>
            <Plus size={19} />
            Add new task
          </button>
        </header>

        <section className="stats-grid">
          <div className="stat-card">
            <div className="stat-icon purple"><ListTodo /></div>
            <span>Total tasks</span>
            <strong>{stats.total}</strong>
          </div>

          <div className="stat-card">
            <div className="stat-icon blue"><Clock3 /></div>
            <span>In progress</span>
            <strong>{stats.progress}</strong>
          </div>

          <div className="stat-card">
            <div className="stat-icon orange"><CircleDashed /></div>
            <span>To do</span>
            <strong>{stats.todo}</strong>
          </div>

          <div className="stat-card">
            <div className="stat-icon green"><CheckCircle2 /></div>
            <span>Completed</span>
            <strong>{stats.completed}</strong>
          </div>
        </section>

        {showForm && (
          <section className="task-form-card">
            <div className="form-heading">
              <h2>{editingId ? "Edit task" : "Create a new task"}</h2>
              <button className="icon-btn" onClick={resetForm} type="button">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <label>Task title</label>
              <input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="What needs to be done?"
                maxLength={200}
                required
              />

              <label>Description</label>
              <textarea
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Add some details..."
                rows={3}
              />

              <label>Status</label>
              <select
                value={status}
                onChange={(event) => setStatus(event.target.value)}
              >
                {statuses.map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>

              <div className="form-actions">
                <button type="button" className="cancel-btn" onClick={resetForm}>
                  Cancel
                </button>
                <button type="submit" className="add-task-btn" disabled={saving}>
                  {saving ? "Saving..." : editingId ? "Save changes" : "Create task"}
                </button>
              </div>
            </form>
          </section>
        )}

        <section className="tasks-section">
          <div className="tasks-heading">
            <div>
              <h2>Your tasks</h2>
              <p>Manage and track your work.</p>
            </div>

            <div className="task-search">
              <Search size={18} />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search tasks..."
              />
            </div>
          </div>

          <div className="filter-tabs">
            {["All", ...statuses].map((item) => (
              <button
                key={item}
                className={filter === item ? "filter-tab active" : "filter-tab"}
                onClick={() => setFilter(item)}
              >
                {item}
              </button>
            ))}
          </div>

          {error && <div className="error-message">{error}</div>}

          {loading ? (
            <div className="empty-state">Loading your tasks...</div>
          ) : filteredTasks.length === 0 ? (
            <div className="empty-state">
              <CheckSquare size={38} />
              <h3>No tasks found</h3>
              <p>Create a task or change your search/filter.</p>
              <button className="add-task-btn" onClick={openCreateForm}>
                <Plus size={18} /> Create your first task
              </button>
            </div>
          ) : (
            <div className="task-list">
              {filteredTasks.map((task) => (
                <article className="task-card" key={task.id}>
                  <div className="task-card-content">
                    <div className="task-title-row">
                      <h3>{task.title}</h3>
                      <span className={`status-badge ${statusClass(task.status)}`}>
                        {task.status}
                      </span>
                    </div>

                    <p>{task.description || "No description provided."}</p>

                    <div className="task-card-footer">
                      <select
                        aria-label={`Status for ${task.title}`}
                        value={task.status}
                        onChange={(event) =>
                          handleStatusChange(task, event.target.value)
                        }
                      >
                        {statuses.map((item) => (
                          <option key={item} value={item}>{item}</option>
                        ))}
                      </select>

                      <div className="task-actions">
                        <button
                          className="icon-btn"
                          title="Edit task"
                          onClick={() => openEditForm(task)}
                        >
                          <Pencil size={17} />
                        </button>
                        <button
                          className="icon-btn delete-btn"
                          title="Delete task"
                          onClick={() => handleDelete(task.id)}
                        >
                          <Trash2 size={17} />
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
