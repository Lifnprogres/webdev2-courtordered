// Vue 3 front end for the CourtOrdered.me course catalog.
// Vue is loaded from a CDN in index.html, which gives us the global "Vue" object.
// All data lives in Vue's reactive state; changing it re-renders the page with no reload.
// Since Milestone 3 courses come from MongoDB, so each course is identified by its "_id".
const { createApp } = Vue;

// An empty form, used when the page loads and after each save.
function emptyForm() {
  return { title: "", category: "", hours: 4, summary: "" };
}

createApp({
  // Reactive state: Vue watches these values and updates the page when they change.
  data() {
    return {
      courses: [],          // what the list shows
      categories: [],       // options for the filter dropdown
      categoryFilter: "",   // "" means all categories
      form: emptyForm(),    // add/edit form fields
      editingId: null,      // id of the course being edited, or null when adding
      loading: true,
      message: "",
      error: "",
      errorDetails: []      // list of validation problems from a 400 response
    };
  },

  // mounted() runs once when Vue attaches to the page: load the courses right away.
  async mounted() {
    await this.loadCourses();
  },

  methods: {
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

    // POST a new course, or PUT changes to an existing one. No page reload.
    async saveCourse() {
      this.message = "";
      this.error = "";
      this.errorDetails = [];
      const url = this.editingId ? "/api/courses/" + this.editingId : "/api/courses";
      const method = this.editingId ? "PUT" : "POST";
      try {
        const res = await fetch(url, {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(this.form)
        });
        const data = await res.json();
        if (res.status === 400 && data.details) {
          // Validation failed on the server: show each problem under the form.
          this.error = data.error;
          this.errorDetails = data.details;
          return;
        }
        if (!res.ok) throw new Error(data.error || "Save failed (" + res.status + ")");
        this.message = (this.editingId ? "Updated: " : "Added: ") + data.title;
        this.cancelEdit();
        this.categoryFilter = "";
        await this.loadCourses(); // refresh the list from the server
      } catch (err) {
        this.error = err.message;
      }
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
      const res = await fetch("/api/courses/" + course._id, { method: "DELETE" });
      if (res.status === 204) {
        this.courses = this.courses.filter((c) => c._id !== course._id);
        this.message = "Deleted: " + course.title;
      } else {
        const data = await res.json().catch(() => ({}));
        this.error = data.error || "Delete failed (" + res.status + ")";
      }
    }
  }
}).mount("#app");
