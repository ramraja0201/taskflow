import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AlertCircle, Calendar, FolderKanban, Plus, Search } from "lucide-react";
import { projectService } from "../services/projectService";
import { getApiError } from "../services/api";
import { useDebounce } from "../hooks/useDebounce";
import { useToast } from "../context/ToastContext";
import { PROJECT_STATUS_META, ROLE_META } from "../utils/constants";
import { formatDate } from "../utils/formatUtils";
import { Button } from "../components/common/Button";
import { Badge } from "../components/common/Badge";
import { Avatar } from "../components/common/Avatar";
import { ProgressBar } from "../components/common/ProgressBar";
import { EmptyState } from "../components/common/EmptyState";
import { ProjectFormModal } from "../components/projects/ProjectFormModal";

export function ProjectsPage() {
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [createOpen, setCreateOpen] = useState(false);

  const [search, setSearch] = useState(searchParams.get("search") || "");
  const [status, setStatus] = useState("");
  const [archived, setArchived] = useState(false);

  const debouncedSearch = useDebounce(search, 300);

  // Sync topbar quick search (?search=...) into input
  useEffect(() => {
    const param = searchParams.get("search");
    if (param !== null && param !== search) {
      setSearch(param);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const fetchProjects = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { projects: items } = await projectService.listProjects({
        ...(debouncedSearch ? { search: debouncedSearch } : {}),
        ...(status && !archived ? { status } : {}),
        archived: archived ? "true" : "false",
        limit: 50,
      });
      setProjects(items);
    } catch (err) {
      setError(getApiError(err, "Unable to load projects.").message);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, status, archived]);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  async function handleCreateProject(payload) {
    await projectService.createProject(payload);
    toast.success("Project created");
    fetchProjects();
  }

  return (
    <div>
      <div className="page-header">
        <div className="page-header-meta">
          <h1>Projects</h1>
          <p>Manage workspaces, track completion, and collaborate with your teams.</p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus size={16} />
          <span>New project</span>
        </Button>
      </div>

      <div className="toolbar">
        <div className="toolbar-group">
          <div className="search-input-wrap">
            <Search size={15} />
            <input
              type="search"
              className="input"
              placeholder="Search projects..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                if (!e.target.value && searchParams.has("search")) {
                  searchParams.delete("search");
                  setSearchParams(searchParams, { replace: true });
                }
              }}
            />
          </div>

          {!archived && (
            <select
              className="select filter-select"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              aria-label="Filter by project status"
            >
              <option value="">All statuses</option>
              <option value="PLANNING">Planning</option>
              <option value="ACTIVE">Active</option>
              <option value="ON_HOLD">On Hold</option>
              <option value="COMPLETED">Completed</option>
            </select>
          )}
        </div>

        <div className="segmented" role="group" aria-label="Archive filter">
          <button type="button" className={!archived ? "active" : ""} onClick={() => setArchived(false)}>
            Active
          </button>
          <button type="button" className={archived ? "active" : ""} onClick={() => setArchived(true)}>
            Archived
          </button>
        </div>
      </div>

      {error && (
        <div className="alert alert-error" role="alert" style={{ marginBottom: 16 }}>
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="empty-state" style={{ paddingTop: 72 }}>
          <div className="spinner" />
          <p className="text-sm text-secondary">Loading projects...</p>
        </div>
      ) : projects.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={FolderKanban}
            title={archived ? "No archived projects" : "No projects found"}
            description={
              archived
                ? "Archived projects will be stored here in read-only mode."
                : "Create your first project or adjust your search filters."
            }
            action={
              !archived && (
                <Button onClick={() => setCreateOpen(true)}>
                  <Plus size={15} /> Create project
                </Button>
              )
            }
          />
        </div>
      ) : (
        <div className="projects-grid">
          {projects.map((project) => {
            const statusMeta = PROJECT_STATUS_META[project.status] || PROJECT_STATUS_META.PLANNING;
            const roleMeta = ROLE_META[project.myRole] || ROLE_META.VIEWER;
            const visibleMembers = project.members.slice(0, 4);
            const extraCount = project.members.length - visibleMembers.length;

            return (
              <Link key={project.id} to={`/projects/${project.id}`} className="project-card">
                <div className="project-card-top">
                  <div className="project-card-title">{project.name}</div>
                  <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
                </div>

                <p className="project-card-desc">
                  {project.description || "No description provided yet."}
                </p>

                <ProgressBar
                  value={project.metrics?.completionPercentage ?? 0}
                  label={`${project.metrics?.completedTasks ?? 0}/${project.metrics?.totalTasks ?? 0} tasks done`}
                />

                <div className="project-card-footer">
                  <div className="avatar-stack">
                    {visibleMembers.map((m) => (
                      <Avatar key={m.id} name={m.user.name} src={m.user.avatarUrl} size="sm" />
                    ))}
                    {extraCount > 0 && (
                      <span className="avatar avatar-sm" style={{ fontSize: 10 }}>
                        +{extraCount}
                      </span>
                    )}
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    {project.deadline && (
                      <span className="text-xs text-muted" style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                        <Calendar size={12} /> {formatDate(project.deadline)}
                      </span>
                    )}
                    <Badge tone={roleMeta.tone}>{roleMeta.label}</Badge>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      <ProjectFormModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onSubmit={handleCreateProject}
      />
    </div>
  );
}
