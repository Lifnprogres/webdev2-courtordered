// Vue 3 front end for the CourtOrdered.me course catalog.
// Vue is loaded from a CDN in index.html, which gives us the global "Vue" object.
// All data lives in Vue's reactive state; changing it re-renders the page with no reload.
// Courses come from MongoDB, so each course is identified by its "_id".
//
// Sign-in uses a session cookie (co.sid) that the browser sends automatically on
// same-origin fetch() calls. The cookie is httpOnly, so this code never sees it.
const { createApp } = Vue;

// An empty course form, used when the page loads and after each save.
function emptyForm() {
  return { title: "", category: "", hours: 4, summary: "" };
}

createApp({
  // Reactive state: Vue watches these values and updates the page when they change.
  data() {
    return {
      // account
      user: null,                 // { id, email, role } when signed in
      authMode: "login",          // "login" or "register"
      authForm: { email: "", password: "" },
      authError: "",
      authErrorDetails: [],
      // courses
      courses: [],
      categories: [],
      categoryFilter: "",         // "" means all categories
      form: emptyForm(),
      editingId: null,            // _id of the course being edited, or null when adding
      loading: true,
      message: "",
      error: "",
      errorDetails: []            // validation problems from a 400 response
    };
  },

  computed: {
    // Show admin controls only for admins (the server checks again on every request).
    isAdmin() {
      return Boolean(this.user && this.user.role === "admin");
    }
  },

  // mounted() runs once when Vue attaches to the page.
  async mounted() {
    await Promise.all([this.loadMe(), this.loadCourses()]);
  },

  methods: {
    // ---------- account ----------

    // Ask the server who is signed in (401 just means nobody).
    async loadMe() {
      const res = await fetch("/api/auth/me");
      this.user = res.ok ? (await res.json()).user : null;
    },

    toggleAuthMode() {
      this.authMode = this.authMode === "login" ? "register" : "login";
      this.authError = "";
      this.authErrorDetails = [];
    },

    // POST /api/auth/login or /api/auth/register.
    async submitAuth() {
      this.authError = "";
      this.authErrorDetails = [];
      const url = this.authMode === "login" ? "/api/auth/login" : "/api/auth/register";
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(this.authForm)
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        this.authError = data.error || "Sign-in failed (" + res.status + ")";
        this.authErrorDetails = data.details || [];
        return;
      }
      this.user = data.user;
      this.authForm = { email: "", password: "" }; // don't keep the password around
      this.message = "";
    },

    // POST /api/auth/logout: the server destroys the session.
    async logout() {
      await fetch("/api/auth/logout", { method: "POST" });
      this.user = null;
      this.cancelEdit();
    },

    // ---------- courses ----------

    // GET /api/courses (optionally filtered) and put the result into state.
    async loadCourses() {
      this.loading = true;
      this.error = "";
      try {
        const query = this.categoryFilter ? "?category=" + encodeURIComponent(this.categoryFilter) : "";
        const res = await fetch("/api/courses" + query);
        if (!res.ok) throw new Error("Could not load courses (" + res.status + ")");
        this.courses = await res.json();
        // Only rebuild the dropdown from the full list, so options don't vanish while filtering.
        if (!this.categoryFilter) {
          this.categories = [...new Set(this.courses.map((c) => c.category))].sort();
        }
      } catch (err) {
        this.error = err.message;
      } finally {
        this.loading = false;
      }
    },

    // Turn a 401 / 403 / 400 response into a friendly message.
    async showApiError(res) {
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        this.user = null; // session expired or signed out
        this.error = "Please log in again.";
      } else if (res.status === 403) {
        this.error = "Only admins can change courses.";
      } else {
        this.error = data.error || "Request failed (" + res.status + ")";
      }
      this.errorDetails = data.details || [];
    },

    // POST a new course, or PUT changes to an existing one. No page reload.
    async saveCourse() {
      this.message = "";
      this.error = "";
      this.errorDetails = [];
      const url = this.editingId ? "/api/courses/" + this.editingId : "/api/courses";
      const method = this.editingId ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(this.form)
      });
      if (!res.ok) return this.showApiError(res);
      const data = await res.json();
      this.message = (this.editingId ? "Updated: " : "Added: ") + data.title;
      this.cancelEdit();
      this.categoryFilter = "";
      await this.loadCourses(); // refresh the list from the server
    },

    // Copy a course into the form so it can be edited.
    startEdit(course) {
      this.editingId = course._id;
      this.form = { title: course.title, category: course.category, hours: course.hours, summary: course.summary };
    },

    cancelEdit() {
      this.editingId = null;
      this.form = emptyForm();
    },

    // DELETE a course, then remove it from state so the list updates instantly.
    async deleteCourse(course) {
      if (!confirm('Delete "' + course.title + '"?')) return;
      this.error = "";
      this.errorDetails = [];
      const res = await fetch("/api/courses/" + course._id, { method: "DELETE" });
      if (res.status !== 204) return this.showApiError(res);
      this.courses = this.courses.filter((c) => c._id !== course._id);
      this.message = "Deleted: " + course.title;
    }
  }
}).mount("#app");
