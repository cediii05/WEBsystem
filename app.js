window.SkillCareerAPI = {
    async request(action, options = {}) {
        if (window.location.protocol === "file:") {
            throw new Error(
                "This app is opened as a local file. Start the PHP server with `php -S 127.0.0.1:8000` from the project folder, then open http://127.0.0.1:8000/Login.html."
            );
        }

        const method = options.method || "GET";
        const headers = { Accept: "application/json" };
        const requestOptions = {
            method,
            credentials: "same-origin",
            headers
        };

        if (options.body !== undefined) {
            headers["Content-Type"] = "application/json";
            requestOptions.body = JSON.stringify(options.body);
        }
        if (method !== "GET") {
            headers["X-Requested-With"] = "XMLHttpRequest";
        }

        let response;
        try {
            response = await fetch(
                "api.php?action=" + encodeURIComponent(action) + (options.query || ""),
                requestOptions
            );
        } catch (error) {
            throw new Error("Cannot reach the PHP API. Open this site through a PHP web server, not as a file.");
        }

        let responseText;
        try {
            responseText = await response.text();
        } catch (error) {
            throw new Error("Could not read the PHP API response.");
        }

        let payload;
        try {
            payload = JSON.parse(responseText);
        } catch (error) {
            if (response.status === 405) {
                throw new Error(
                    "The app reached a server that does not run the PHP API (HTTP 405). In XAMPP, start Apache and open the project through http://localhost/WEBsystem/Login.html. Make sure the project folder is inside C:\\xampp\\htdocs and do not use VS Code Live Server."
                );
            }
            throw new Error(
                "The PHP API returned a non-JSON response (HTTP " +
                response.status +
                "). Check that this page and api.php are served by the same PHP server."
            );
        }

        if (!response.ok) {
            const apiError = new Error(payload.error || "The request failed.");
            apiError.status = response.status;
            throw apiError;
        }

        return payload;
    },

    showError(error, targetId) {
        console.error(error);
        const target = document.getElementById(targetId || "apiConnectionStatus");
        if (target) {
            target.textContent = error.message || "The request failed.";
            target.hidden = false;
            target.classList.add("error");
            return;
        }
        window.alert(error.message || "The request failed.");
    },

    async requireUser() {
        try {
            const response = await this.request("me");
            const user = response.user;
            const name = user.fullName || "Student";
            const initial = name.trim().charAt(0).toUpperCase() || "?";
            const details = [user.course, user.yearLevel].filter(Boolean).join(" · ");
            const adminAccessButton = document.getElementById("adminAccessButton");

            if (adminAccessButton) {
                adminAccessButton.hidden = user.role !== "admin";
            }

            ["sidebarName"].forEach(id => {
                const element = document.getElementById(id);
                if (element) element.textContent = name;
            });
            ["sidebarCourse"].forEach(id => {
                const element = document.getElementById(id);
                if (element) element.textContent = details || "Student account";
            });
            ["sidebarAvatar", "topAvatar"].forEach(id => {
                const element = document.getElementById(id);
                if (element) element.textContent = initial;
            });

            const welcomeName = document.getElementById("welcomeName");
            if (welcomeName) welcomeName.textContent = name.split(/\s+/)[0];

            const profileName = document.getElementById("profileName");
            if (profileName) profileName.textContent = name;

            const profileCourse = document.getElementById("profileCourse");
            if (profileCourse) profileCourse.textContent = user.course;

            const fullName = document.getElementById("fullName");
            if (fullName) fullName.value = name;

            const studentId = document.getElementById("studentId");
            if (studentId) studentId.value = user.studentId;

            const email = document.getElementById("email");
            if (email) email.value = user.email;

            const yearLevel = document.getElementById("yearLevel");
            if (yearLevel) yearLevel.value = user.yearLevel;

            if (document.documentElement.dataset.page === "admin" && user.role !== "admin") {
                window.location.replace("Dashboard.html");
                return null;
            }

            return user;
        } catch (error) {
            if (error.status === 401) {
                window.location.replace("Login.html");
                return null;
            }
            this.showError(error);
            return null;
        }
    },

    async logout() {
        try {
            await this.request("logout", { method: "POST" });
            window.location.href = "Login.html";
        } catch (error) {
            this.showError(error);
        }
    }
};

if (document.documentElement.dataset.page !== "login") {
    window.SkillCareerAPI.requireUser();
}

// Login page
(function () {
    if (document.documentElement.dataset.page !== 'login') return;

const signInForm = document.getElementById("signInForm");
const registerForm = document.getElementById("registerForm");

const showRegister = document.getElementById("showRegister");
const backToLogin = document.getElementById("backToLogin");
const themeToggle = document.getElementById("themeToggle");

// SWITCH BETWEEN LOGIN AND REGISTER

function showForm(formToShow) {
    const isRegister = formToShow === "register";

    signInForm.classList.toggle("hidden", isRegister);
    registerForm.classList.toggle("hidden", !isRegister);

    clearMessages();
}

// CLEAR FORM MESSAGES

function clearMessages() {
    document.querySelectorAll(".form-message").forEach(message => {
        message.textContent = "";
        message.classList.remove("success");
    });
}

// OPEN REGISTER FORM

showRegister.addEventListener("click", function(event) {
    event.preventDefault();
    showForm("register");
});

// BACK TO LOGIN

backToLogin.addEventListener("click", function(event) {
    event.preventDefault();
    showForm("login");
});

// SHOW / HIDE PASSWORD

document.querySelectorAll("[data-toggle-password]").forEach(button => {

    button.addEventListener("click", function() {

        const input = document.getElementById(
            button.dataset.togglePassword
        );

        const shouldShow = input.type === "password";

        input.type = shouldShow ? "text" : "password";

        button.setAttribute(
            "aria-label",
            shouldShow ? "Hide password" : "Show password"
        );

        button.textContent = shouldShow ? "⊘" : "◉";

    });

});

// DARK / LIGHT MODE

const savedTheme = localStorage.getItem("skillcareer-theme");

if (savedTheme === "dark") {
    document.body.classList.add("dark");
}

themeToggle.addEventListener("click", function() {

    document.body.classList.toggle("dark");

    localStorage.setItem(
        "skillcareer-theme",
        document.body.classList.contains("dark")
            ? "dark"
            : "light"
    );

});

// LOGIN FORM

signInForm.addEventListener("submit", async function(event) {

    event.preventDefault();

    const email = document.getElementById("loginEmail").value.trim();
    const password = document.getElementById("loginPassword").value;

    const message = document.getElementById("loginMessage");

    if (!email || !password) {
        message.textContent =
            "Please enter your email/username and password.";
        return;
    }

    try {
        const response = await window.SkillCareerAPI.request("login", {
            method: "POST",
            body: { identifier: email, password }
        });
        window.location.href = response.user.role === "admin"
            ? "Admin.html"
            : "Dashboard.html";
    } catch (error) {
        message.textContent = error.message;
    }

});

// REGISTRATION FORM

registerForm.addEventListener("submit", async function(event) {

    event.preventDefault();

    const password = document.getElementById("registerPassword").value;
    const confirmPassword = document.getElementById("confirmPassword").value;

    const email = document.getElementById("registerEmail").value.trim();

    const message = document.getElementById("registerMessage");

    // CHECK PASSWORD LENGTH

    if (password.length < 8) {

        message.textContent =
            "Your password must be at least 8 characters.";

        return;

    }

    // CONFIRM PASSWORD

    if (password !== confirmPassword) {

        message.textContent = "Passwords do not match.";
        return;

    }

    // CHECK TERMS

    if (!document.getElementById("agreeTerms").checked) {

        message.textContent =
            "Please agree to the Terms and Privacy Notice.";

        return;

    }

    try {
        await window.SkillCareerAPI.request("register", {
            method: "POST",
            body: {
                fullName: document.getElementById("fullName").value.trim(),
                studentId: document.getElementById("studentId").value.trim(),
                email,
                password,
                course: document.getElementById("course").value,
                yearLevel: document.getElementById("yearLevel").value,
                termsAccepted: document.getElementById("agreeTerms").checked
            }
        });
        window.location.href = "Dashboard.html";
    } catch (error) {
        message.textContent = error.message;
    }

});

// FORGOT PASSWORD

document.getElementById("forgotLink").addEventListener("click", function(event) {

    event.preventDefault();

    document.getElementById("loginMessage").textContent =
        "Password reset is not available yet. Contact your administrator.";

});
})();

// Admin page
(function () {
    if (document.documentElement.dataset.page !== "admin") return;

    const feedback = document.getElementById("adminFeedback");
    const tabButtons = document.querySelectorAll(".admin-tabs [data-tab]");
    const tabs = document.querySelectorAll(".tab-content");
    const careerItems = new Map();
    const resourceItems = new Map();
    const questionItems = new Map();

    function setFeedback(message, isError) {
        feedback.textContent = message;
        feedback.hidden = !message;
        feedback.classList.toggle("error", Boolean(isError));
    }

    function makeCell(row, value) {
        const cell = document.createElement("td");
        cell.textContent = value === null || value === undefined ? "—" : String(value);
        row.appendChild(cell);
        return cell;
    }

    function addRowActions(row, id, type) {
        const cell = document.createElement("td");
        const edit = document.createElement("button");
        edit.type = "button";
        edit.className = "admin-action";
        edit.dataset.action = "edit";
        edit.dataset.id = id;
        edit.textContent = "Edit";
        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "admin-action danger";
        remove.dataset.action = "delete";
        remove.dataset.id = id;
        remove.dataset.type = type;
        remove.textContent = "Delete";
        cell.append(edit, remove);
        row.appendChild(cell);
    }

    async function loadOverview() {
        const data = await window.SkillCareerAPI.request("admin-overview");
        document.getElementById("adminStudentCount").textContent = data.students;
        document.getElementById("adminAssessmentCount").textContent = data.assessments;
        document.getElementById("adminAverageScore").textContent =
            data.averageReadiness + "%";
        document.getElementById("adminRoadmapCount").textContent = data.activeRoadmaps;

        const trend = document.getElementById("adminTrend");
        const labels = document.getElementById("adminTrendLabels");
        trend.replaceChildren();
        labels.replaceChildren();
        data.trend.forEach(item => {
            const bar = document.createElement("div");
            bar.className = "admin-trend-bar";
            bar.style.height = Math.max(4, item.average) + "%";
            bar.title = item.label + ": " + item.average + "%";
            trend.appendChild(bar);
            const label = document.createElement("span");
            label.textContent = item.label;
            labels.appendChild(label);
        });

        const gaps = document.getElementById("adminSkillGaps");
        gaps.replaceChildren();
        if (data.skillGaps.length === 0) {
            gaps.textContent = "No assessment data available yet.";
        } else {
            data.skillGaps.forEach(item => {
                const gap = document.createElement("div");
                gap.className = "admin-gap";
                const name = document.createElement("strong");
                name.textContent = item.name;
                const average = document.createElement("span");
                average.textContent = item.average + "% average";
                gap.append(name, average);
                gaps.appendChild(gap);
            });
        }
    }

    async function loadStudents() {
        const [response] = await Promise.all([
            window.SkillCareerAPI.request("admin-students")
        ]);
        const body = document.getElementById("adminStudentsTable");
        body.replaceChildren();
        response.items.forEach(student => {
            const row = document.createElement("tr");
            [
                student.fullName,
                student.studentId,
                student.email,
                student.yearLevel,
                student.assessmentCount,
                student.bestScore === null ? "—" : student.bestScore + "%"
            ].forEach(value => makeCell(row, value));
            body.appendChild(row);
        });
        document.getElementById("adminStudentsEmpty").hidden = response.items.length > 0;
    }

    async function loadAssessments() {
        const response = await window.SkillCareerAPI.request("admin-assessments");
        const body = document.getElementById("adminAssessmentsTable");
        body.replaceChildren();
        response.items.forEach(item => {
            const row = document.createElement("tr");
            const date = new Date(item.completedAt);
            [
                item.studentName,
                item.studentId,
                item.score + " / " + item.totalQuestions + " (" + item.percentage + "%)",
                Number.isNaN(date.getTime()) ? item.completedAt : date.toLocaleString()
            ].forEach(value => makeCell(row, value));
            body.appendChild(row);
        });
        document.getElementById("adminAssessmentsEmpty").hidden = response.items.length > 0;
    }

    async function loadCareers() {
        const response = await window.SkillCareerAPI.request("admin-careers");
        const body = document.getElementById("adminCareersTable");
        body.replaceChildren();
        careerItems.clear();
        response.items.forEach(item => {
            careerItems.set(String(item.id), item);
            const row = document.createElement("tr");
            makeCell(row, item.name);
            makeCell(row, item.category);
            makeCell(row, item.match + "%");
            addRowActions(row, item.id, "career");
            body.appendChild(row);
        });
    }

    async function loadResources() {
        const response = await window.SkillCareerAPI.request("admin-resources");
        const body = document.getElementById("adminResourcesTable");
        body.replaceChildren();
        resourceItems.clear();
        response.items.forEach(item => {
            resourceItems.set(String(item.id), item);
            const row = document.createElement("tr");
            makeCell(row, item.title);
            makeCell(row, item.category);
            makeCell(row, item.url);
            addRowActions(row, item.id, "resource");
            body.appendChild(row);
        });
    }

    async function loadQuestions() {
        const response = await window.SkillCareerAPI.request("admin-assessment-questions");
        const body = document.getElementById("adminQuestionsTable");
        body.replaceChildren();
        questionItems.clear();
        response.items.forEach(item => {
            questionItems.set(String(item.id), item);
            const row = document.createElement("tr");
            makeCell(row, item.category);
            makeCell(row, item.question);
            makeCell(row, item.options[item.correctOption] || "—");
            addRowActions(row, item.id, "question");
            body.appendChild(row);
        });
        document.getElementById("adminQuestionsEmpty").hidden = response.items.length > 0;
    }

    async function selectTab(name) {
        tabButtons.forEach(button => button.classList.toggle("active", button.dataset.tab === name));
        tabs.forEach(tab => tab.classList.toggle("active", tab.id === name));
        try {
            setFeedback("", false);
            if (name === "dashboard") await loadOverview();
            if (name === "students") await loadStudents();
            if (name === "assessments") await loadAssessments();
            if (name === "questions") await loadQuestions();
            if (name === "careers") await loadCareers();
            if (name === "resources") await loadResources();
        } catch (error) {
            setFeedback(error.message, true);
        }
    }

    tabButtons.forEach(button => {
        button.addEventListener("click", () => selectTab(button.dataset.tab));
    });

    function resetCareerForm() {
        document.getElementById("adminCareerForm").reset();
        document.getElementById("adminCareerId").value = "";
        document.getElementById("adminCareerCancel").hidden = true;
    }

    function resetResourceForm() {
        document.getElementById("adminResourceForm").reset();
        document.getElementById("adminResourceId").value = "";
        document.getElementById("adminResourceCancel").hidden = true;
    }

    function resetQuestionForm() {
        document.getElementById("adminQuestionForm").reset();
        document.getElementById("adminQuestionId").value = "";
        document.getElementById("adminQuestionCancel").hidden = true;
    }

    document.getElementById("adminCareerCancel").addEventListener("click", resetCareerForm);
    document.getElementById("adminResourceCancel").addEventListener("click", resetResourceForm);
    document.getElementById("adminQuestionCancel").addEventListener("click", resetQuestionForm);

    document.getElementById("adminQuestionForm").addEventListener("submit", async event => {
        event.preventDefault();
        const id = document.getElementById("adminQuestionId").value;
        const body = {
            category: document.getElementById("adminQuestionCategory").value.trim(),
            question: document.getElementById("adminQuestionText").value.trim(),
            options: [0, 1, 2, 3].map(index =>
                document.getElementById("adminQuestionOption" + index).value.trim()
            ),
            correctOption: Number(document.getElementById("adminQuestionCorrect").value)
        };
        try {
            await window.SkillCareerAPI.request("admin-assessment-questions", {
                method: id ? "PUT" : "POST",
                body: id ? { ...body, id: Number(id) } : body
            });
            resetQuestionForm();
            await loadQuestions();
            setFeedback(id ? "Assessment question updated." : "Assessment question added.", false);
        } catch (error) {
            setFeedback(error.message, true);
        }
    });

    document.getElementById("adminQuestionsTable").addEventListener("click", async event => {
        const button = event.target.closest("[data-action]");
        if (!button) return;
        const item = questionItems.get(button.dataset.id);
        if (button.dataset.action === "edit" && item) {
            document.getElementById("adminQuestionId").value = item.id;
            document.getElementById("adminQuestionCategory").value = item.category;
            document.getElementById("adminQuestionText").value = item.question;
            item.options.forEach((option, index) => {
                document.getElementById("adminQuestionOption" + index).value = option;
            });
            document.getElementById("adminQuestionCorrect").value = item.correctOption;
            document.getElementById("adminQuestionCancel").hidden = false;
            document.getElementById("adminQuestionCategory").focus();
            return;
        }
        if (button.dataset.action === "delete" &&
            window.confirm("Delete this assessment question? This cannot be undone.")) {
            try {
                await window.SkillCareerAPI.request("admin-assessment-questions", {
                    method: "DELETE",
                    query: "&id=" + encodeURIComponent(button.dataset.id)
                });
                await loadQuestions();
                setFeedback("Assessment question deleted.", false);
            } catch (error) {
                setFeedback(error.message, true);
            }
        }
    });

    document.getElementById("adminCareerForm").addEventListener("submit", async event => {
        event.preventDefault();
        const id = document.getElementById("adminCareerId").value;
        const body = {
            name: document.getElementById("adminCareerName").value.trim(),
            category: document.getElementById("adminCareerCategory").value,
            match: Number(document.getElementById("adminCareerMatch").value),
            skills: document.getElementById("adminCareerSkills").value
                .split(",").map(skill => skill.trim()).filter(Boolean),
            strength: document.getElementById("adminCareerStrength").value.trim(),
            description: document.getElementById("adminCareerDescription").value.trim()
        };
        try {
            await window.SkillCareerAPI.request("admin-careers", {
                method: id ? "PUT" : "POST",
                body: id ? { ...body, id: Number(id) } : body
            });
            resetCareerForm();
            await loadCareers();
            setFeedback("Career saved.", false);
        } catch (error) {
            setFeedback(error.message, true);
        }
    });

    document.getElementById("adminResourceForm").addEventListener("submit", async event => {
        event.preventDefault();
        const id = document.getElementById("adminResourceId").value;
        const body = {
            title: document.getElementById("adminResourceTitle").value.trim(),
            category: document.getElementById("adminResourceCategory").value,
            description: document.getElementById("adminResourceDescription").value.trim(),
            url: document.getElementById("adminResourceUrl").value.trim()
        };
        try {
            await window.SkillCareerAPI.request("admin-resources", {
                method: id ? "PUT" : "POST",
                body: id ? { ...body, id: Number(id) } : body
            });
            resetResourceForm();
            await loadResources();
            setFeedback("Resource saved.", false);
        } catch (error) {
            setFeedback(error.message, true);
        }
    });

    async function handleContentAction(event, type) {
        const button = event.target.closest("[data-action]");
        if (!button) return;
        const collection = type === "career" ? careerItems : resourceItems;
        const item = collection.get(button.dataset.id);
        const endpoint = type === "career" ? "admin-careers" : "admin-resources";

        if (button.dataset.action === "edit" && item) {
            if (type === "career") {
                document.getElementById("adminCareerId").value = item.id;
                document.getElementById("adminCareerName").value = item.name;
                document.getElementById("adminCareerCategory").value = item.category;
                document.getElementById("adminCareerMatch").value = item.match;
                document.getElementById("adminCareerSkills").value = item.skills.join(", ");
                document.getElementById("adminCareerStrength").value = item.strength;
                document.getElementById("adminCareerDescription").value = item.description;
                document.getElementById("adminCareerCancel").hidden = false;
                document.getElementById("adminCareerName").focus();
            } else {
                document.getElementById("adminResourceId").value = item.id;
                document.getElementById("adminResourceTitle").value = item.title;
                document.getElementById("adminResourceCategory").value = item.category;
                document.getElementById("adminResourceDescription").value = item.description;
                document.getElementById("adminResourceUrl").value = item.url;
                document.getElementById("adminResourceCancel").hidden = false;
                document.getElementById("adminResourceTitle").focus();
            }
            return;
        }

        if (button.dataset.action === "delete" &&
            window.confirm("Delete this " + type + "? This cannot be undone.")) {
            try {
                await window.SkillCareerAPI.request(endpoint, {
                    method: "DELETE",
                    query: "&id=" + encodeURIComponent(button.dataset.id)
                });
                if (type === "career") await loadCareers();
                else await loadResources();
                setFeedback(type === "career" ? "Career deleted." : "Resource deleted.", false);
            } catch (error) {
                setFeedback(error.message, true);
            }
        }
    }

    document.getElementById("adminCareersTable").addEventListener("click", event => {
        handleContentAction(event, "career");
    });
    document.getElementById("adminResourcesTable").addEventListener("click", event => {
        handleContentAction(event, "resource");
    });

    document.getElementById("themeToggle").addEventListener("click", () => {
        document.body.classList.toggle("dark");
        const isDark = document.body.classList.contains("dark");
        document.getElementById("themeToggle").innerHTML = isDark
            ? '<i class="fa-regular fa-moon"></i><span>Dark</span>'
            : '<i class="fa-regular fa-sun"></i><span>Light</span>';
        localStorage.setItem("skillcareer-theme", isDark ? "dark" : "light");
    });
    if (localStorage.getItem("skillcareer-theme") === "dark") {
        document.body.classList.add("dark");
        document.getElementById("themeToggle").innerHTML =
            '<i class="fa-regular fa-moon"></i><span>Dark</span>';
    }
    document.getElementById("notificationBtn").addEventListener("click", () => {
        alert("You're all caught up with your notifications!");
    });
    document.getElementById("menuToggle").addEventListener("click", event => {
        event.stopPropagation();
        document.getElementById("sidebar").classList.toggle("open");
    });
    document.addEventListener("click", event => {
        const sidebar = document.getElementById("sidebar");
        const menuToggle = document.getElementById("menuToggle");
        if (window.innerWidth <= 900 &&
            !sidebar.contains(event.target) &&
            !menuToggle.contains(event.target)) {
            sidebar.classList.remove("open");
        }
    });
    document.querySelectorAll(".nav-link").forEach(link => {
        link.addEventListener("click", () => {
            if (window.innerWidth <= 900) {
                document.getElementById("sidebar").classList.remove("open");
            }
        });
    });
    document.getElementById("signOut").addEventListener("click", event => {
        event.preventDefault();
        if (window.confirm("Are you sure you want to sign out?")) {
            window.SkillCareerAPI.logout();
        }
    });

    selectTab("dashboard");
})();
// Dashboard page
(function () {
    if (document.documentElement.dataset.page !== 'dashboard') return;

const themeToggle = document.getElementById("themeToggle");
const menuToggle = document.getElementById("menuToggle");
const sidebar = document.getElementById("sidebar");

const notificationBtn = document.getElementById("notificationBtn");
const notificationPopup = document.getElementById("notificationPopup");

// DARK AND LIGHT MODE

const savedTheme = localStorage.getItem("skillcareer-theme");

if (savedTheme === "dark") {
    document.body.classList.add("dark");
    themeToggle.innerHTML = '<i class="fa-regular fa-moon"></i><span>Dark</span>';
}

themeToggle.addEventListener("click", function() {

    document.body.classList.toggle("dark");

    const isDark = document.body.classList.contains("dark");

    localStorage.setItem(
        "skillcareer-theme",
        isDark ? "dark" : "light"
    );

    themeToggle.innerHTML = isDark
        ? '<i class="fa-regular fa-moon"></i><span>Dark</span>'
        : '<i class="fa-regular fa-sun"></i><span>Light</span>';

});


// MOBILE SIDEBAR

menuToggle.addEventListener("click", function() {
    sidebar.classList.toggle("open");
});

// CLOSE SIDEBAR WHEN CLICKING OUTSIDE

document.addEventListener("click", function(event) {

    if (
        window.innerWidth <= 900 &&
        !sidebar.contains(event.target) &&
        !menuToggle.contains(event.target)
    ) {
        sidebar.classList.remove("open");
    }

});


// NOTIFICATIONS

notificationBtn.addEventListener("click", function(event) {

    event.stopPropagation();

    notificationPopup.classList.toggle("show");

});

document.addEventListener("click", function(event) {

    if (!notificationPopup.contains(event.target)) {
        notificationPopup.classList.remove("show");
    }

});


// CONTINUE ASSESSMENT

document.getElementById("continueAssessment")
    .addEventListener("click", function() {

        window.location.href = "Assessment.html";

    });


// START ASSESSMENT

document.getElementById("startAssessment")
    .addEventListener("click", function() {

        window.location.href = "Assessment.html";

    });


// VIEW CAREER

document.getElementById("viewCareer")
    .addEventListener("click", function() {

        window.location.href = "CareerMatch.html";

    });


// SIGN OUT

document.getElementById("signOut")
    .addEventListener("click", function(event) {

        event.preventDefault();

        const confirmLogout = confirm(
            "Are you sure you want to sign out?"
        );

        if (confirmLogout) {
            window.SkillCareerAPI.logout();
        }

    });


// CLOSE MOBILE SIDEBAR AFTER NAVIGATION CLICK

document.querySelectorAll(".nav-link").forEach(link => {

    link.addEventListener("click", function() {

        if (window.innerWidth <= 900) {
            sidebar.classList.remove("open");
        }

    });

});

async function loadDashboardData() {
    try {
        const [resultResponse, roadmapResponse] = await Promise.all([
            window.SkillCareerAPI.request("results"),
            window.SkillCareerAPI.request("roadmap")
        ]);
        const cards = document.querySelectorAll(".stat-card");

        if (resultResponse.result) {
            const skills = resultResponse.result.skills || [];
            const technical = skills.filter(skill =>
                !/soft/i.test(skill.name)
            );
            const soft = skills.find(skill => /soft/i.test(skill.name));
            const averageTechnical = technical.length
                ? Math.round(technical.reduce((total, skill) => total + skill.score, 0) / technical.length)
                : null;

            cards[0].querySelector(".stat-value strong").textContent =
                averageTechnical === null ? "—" : averageTechnical + "%";
            cards[0].querySelector(".stat-value small").textContent =
                averageTechnical === null ? "Complete an assessment" : "Based on your latest result";
            cards[1].querySelector(".stat-value strong").textContent =
                soft ? soft.score + "%" : "—";
            cards[1].querySelector(".stat-value small").textContent =
                soft ? "Based on your latest result" : "No soft-skill result yet";

            document.getElementById("readinessValue").textContent =
                resultResponse.result.percentage + "%";
            document.getElementById("readinessCircle").classList.remove("empty");
        }

        cards[2].querySelector(".stat-value strong").textContent =
            resultResponse.attempts;
        cards[2].querySelector(".stat-value small").textContent =
            resultResponse.attempts === 1 ? "assessment completed" : "assessments completed";
        const activeGoals = roadmapResponse.items.filter(goal => !goal.completed).length;
        cards[3].querySelector(".stat-value strong").textContent =
            roadmapResponse.items.length
                ? Math.round(((roadmapResponse.items.length - activeGoals) / roadmapResponse.items.length) * 100) + "%"
                : "—";
        cards[3].querySelector(".stat-value small").textContent =
            roadmapResponse.items.length
                ? activeGoals + " goals remaining"
                : "Not started";
    } catch (error) {
        window.SkillCareerAPI.showError(error);
    }
}

loadDashboardData();
})();

// Assessment page
(function () {
    if (document.documentElement.dataset.page !== 'assessment') return;

/* =====================================
   ASSESSMENT QUESTIONS
===================================== */

/* =====================================
   VARIABLES
===================================== */

let questions = [];
let currentQuestion = 0;
let answers = [];

const STORAGE_KEY = "skillcareer-assessment-progress";

const questionCategory =
    document.getElementById("questionCategory");

const questionTitle =
    document.getElementById("questionTitle");

const answerList =
    document.getElementById("answerList");

const progressPercentage =
    document.getElementById("progressPercentage");

const progressFill =
    document.getElementById("progressFill");

const questionCount =
    document.getElementById("questionCount");

const answerStatus =
    document.getElementById("answerStatus");

const previousButton =
    document.getElementById("previousQuestion");

const nextButton =
    document.getElementById("nextQuestion");

const finishButton =
    document.getElementById("finishAssessment");

const categoryList =
    document.getElementById("categoryList");

const assessmentLayout =
    document.getElementById("assessmentLayout");

const assessmentStatus =
    document.getElementById("assessmentStatus");


/* =====================================
   RENDER QUESTION
===================================== */

function renderQuestion() {

    const question = questions[currentQuestion];
    if (!question) return;

    questionCategory.textContent = question.category;

    questionTitle.textContent = question.title;

    questionCount.textContent =
        `Question ${currentQuestion + 1} of ${questions.length}`;

    // DISPLAY ANSWERS

    answerList.innerHTML = "";

    question.options.forEach((option, index) => {

        const button = document.createElement("button");

        button.className = "answer-option";

        button.dataset.answer = index;

        const letter = String.fromCharCode(65 + index);

        button.innerHTML = `
            <span class="answer-letter">${letter}</span>
            <span class="answer-text"></span>
        `;

        button.querySelector(".answer-text").textContent = option;

        // RESTORE SELECTED ANSWER

        if (answers[currentQuestion] === index) {
            button.classList.add("selected");
        }

        button.addEventListener("click", function() {

            selectAnswer(index);

        });

        answerList.appendChild(button);

    });

    // PREVIOUS BUTTON

    previousButton.disabled = currentQuestion === 0;

    // NEXT OR FINISH BUTTON

    if (currentQuestion === questions.length - 1) {

        nextButton.classList.add("hidden");
        finishButton.classList.remove("hidden");

    } else {

        nextButton.classList.remove("hidden");
        finishButton.classList.add("hidden");

    }

    // ANSWER STATUS

    if (answers[currentQuestion] !== null) {

        answerStatus.textContent = "Answer selected.";

    } else {

        answerStatus.textContent = "Select your answer to continue.";

    }

    updateProgress();

    updateCategories();

}


/* =====================================
   SELECT ANSWER
===================================== */

function selectAnswer(index) {

    answers[currentQuestion] = index;

    // UPDATE SELECTED DESIGN

    document.querySelectorAll(".answer-option").forEach(button => {

        button.classList.remove("selected");

    });

    const selectedButton =
        document.querySelector(`[data-answer="${index}"]`);

    selectedButton.classList.add("selected");

    answerStatus.textContent = "Answer selected.";

    updateProgress();

    updateCategories();

}


/* =====================================
   UPDATE PROGRESS
===================================== */

function updateProgress() {

    const answered = answers.filter(
        answer => answer !== null
    ).length;

    const percentage = questions.length
        ? Math.round((answered / questions.length) * 100)
        : 0;

    progressPercentage.textContent = percentage + "%";

    progressFill.style.width = percentage + "%";

}


/* =====================================
   UPDATE CATEGORY LIST
===================================== */

function updateCategories() {

    categoryList.querySelectorAll(".category-item").forEach((item, index) => {

        item.classList.remove("active", "completed");

        if (index === currentQuestion) {

            item.classList.add("active");

        }

        if (answers[index] !== null) {

            item.classList.add("completed");

        }

    });

}


/* =====================================
   NEXT QUESTION
===================================== */

nextButton.addEventListener("click", function() {

    if (answers[currentQuestion] === null) {

        answerStatus.textContent =
            "Please select an answer first.";

        return;

    }

    if (currentQuestion < questions.length - 1) {

        currentQuestion++;

        renderQuestion();

    }

});


/* =====================================
   PREVIOUS QUESTION
===================================== */

previousButton.addEventListener("click", function() {

    if (currentQuestion > 0) {

        currentQuestion--;

        renderQuestion();

    }

});


/* =====================================
   CATEGORY NAVIGATION
===================================== */

categoryList.addEventListener("click", function(event) {
    const item = event.target.closest(".category-item");
    if (!item) return;
    currentQuestion = Number(item.dataset.index);
    renderQuestion();
});


/* =====================================
   SAVE PROGRESS
===================================== */

function saveProgress() {

    const progressData = {

        currentQuestion: currentQuestion,

        answers: answers,

        questionIds: questions.map(question => question.id),

        savedAt: new Date().toISOString()

    };

    localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(progressData)
    );

}

document.getElementById("saveProgress")
    .addEventListener("click", function() {

        saveProgress();

        const button = this;

        button.innerHTML =
            '<i class="fa-solid fa-check"></i> Saved!';

        setTimeout(() => {

            button.innerHTML =
                '<i class="fa-regular fa-bookmark"></i> Save progress';

        }, 1800);

    });


/* =====================================
   RESTORE SAVED PROGRESS
===================================== */

function loadProgress() {

    const savedData = localStorage.getItem(STORAGE_KEY);

    if (!savedData) return;

    try {

        const data = JSON.parse(savedData);

        if (
            Array.isArray(data.answers) &&
            data.answers.length === questions.length &&
            Array.isArray(data.questionIds) &&
            data.questionIds.length === questions.length &&
            data.questionIds.every((id, index) => id === questions[index].id)
        ) {

            answers = data.answers.map(answer => {

                if (
                    Number.isInteger(answer) &&
                    answer >= 0 &&
                    answer < 4
                ) {
                    return answer;
                }

                return null;

            });

        }

        if (
            Number.isInteger(data.currentQuestion) &&
            data.currentQuestion >= 0 &&
            data.currentQuestion < questions.length
        ) {

            currentQuestion = data.currentQuestion;

        }

    } catch (error) {

        console.error("Unable to restore assessment progress.", error);

    }

}


/* =====================================
   FINISH ASSESSMENT
===================================== */

const completionModal =
    document.getElementById("completionModal");

finishButton.addEventListener("click", async function() {

    const answered = answers.filter(
        answer => answer !== null
    ).length;

    if (answered !== questions.length) {

        answerStatus.textContent =
            "Please answer all questions before finishing.";

        return;

    }

    finishButton.disabled = true;
    try {
        const result = await window.SkillCareerAPI.request("assessment", {
            method: "POST",
            body: {
                answers: questions.map((question, index) => ({
                    questionId: question.id,
                    answer: answers[index]
                }))
            }
        });

        document.getElementById("completedCount").textContent =
            result.score + " / " + result.totalQuestions + " (" + result.percentage + "%)";
        document.getElementById("completionMessage").textContent =
            "Your result and category breakdown have been saved.";
    } catch (error) {
        answerStatus.textContent = error.message;
        finishButton.disabled = false;
        return;
    }

    try {
        localStorage.removeItem(STORAGE_KEY);
    } catch (error) {
        console.error("Unable to clear saved assessment progress:", error);
    }

    completionModal.classList.add("show");
    finishButton.disabled = false;

});


/* =====================================
   CLOSE COMPLETION MODAL
===================================== */

document.getElementById("closeModal")
    .addEventListener("click", function() {

        window.location.href = "Dashboard.html";

    });


/* =====================================
   DARK / LIGHT MODE
===================================== */

const themeToggle =
    document.getElementById("themeToggle");

const savedTheme =
    localStorage.getItem("skillcareer-theme");

function updateThemeButton() {

    const isDark = document.body.classList.contains("dark");

    themeToggle.innerHTML = isDark
        ? '<i class="fa-regular fa-moon"></i><span>Dark</span>'
        : '<i class="fa-regular fa-sun"></i><span>Light</span>';

}

if (savedTheme === "dark") {

    document.body.classList.add("dark");

}

updateThemeButton();

themeToggle.addEventListener("click", function() {

    document.body.classList.toggle("dark");

    localStorage.setItem(
        "skillcareer-theme",
        document.body.classList.contains("dark")
            ? "dark"
            : "light"
    );

    updateThemeButton();

});


/* =====================================
   NOTIFICATIONS
===================================== */

const notificationBtn =
    document.getElementById("notificationBtn");

const notificationPopup =
    document.getElementById("notificationPopup");

notificationBtn.addEventListener("click", function(event) {

    event.stopPropagation();

    notificationPopup.classList.toggle("show");

});

document.addEventListener("click", function(event) {

    if (
        !notificationPopup.contains(event.target) &&
        !notificationBtn.contains(event.target)
    ) {

        notificationPopup.classList.remove("show");

    }

});


/* =====================================
   MOBILE SIDEBAR
===================================== */

const sidebar =
    document.getElementById("sidebar");

const menuToggle =
    document.getElementById("menuToggle");

menuToggle.addEventListener("click", function(event) {

    event.stopPropagation();

    sidebar.classList.toggle("open");

});

document.addEventListener("click", function(event) {

    if (
        window.innerWidth <= 900 &&
        !sidebar.contains(event.target) &&
        !menuToggle.contains(event.target)
    ) {

        sidebar.classList.remove("open");

    }

});

document.querySelectorAll(".nav-link").forEach(link => {

    link.addEventListener("click", function() {

        if (window.innerWidth <= 900) {

            sidebar.classList.remove("open");

        }

    });

});


/* =====================================
   SIGN OUT
===================================== */

document.getElementById("signOut")
    .addEventListener("click", function(event) {

        event.preventDefault();

        const confirmLogout = confirm(
            "Are you sure you want to sign out?"
        );

        if (confirmLogout) {

            window.SkillCareerAPI.logout();

        }

    });


/* =====================================
   INITIALIZE ASSESSMENT
===================================== */

async function loadAssessmentQuestions() {
    try {
        const response = await window.SkillCareerAPI.request("assessment-questions");
        questions = response.items.map(item => ({
            id: item.id,
            category: item.category,
            title: item.question,
            options: item.options
        }));

        if (questions.some(question =>
            !Number.isInteger(question.id) ||
            typeof question.category !== "string" ||
            typeof question.title !== "string" ||
            !Array.isArray(question.options) ||
            question.options.length !== 4
        )) {
            throw new Error("The assessment questions have an invalid format.");
        }

        if (questions.length === 0) {
            assessmentStatus.textContent =
                "There are no assessment questions yet. Ask an administrator to add questions.";
            document.getElementById("saveProgress").disabled = true;
            return;
        }

        answers = new Array(questions.length).fill(null);
        categoryList.replaceChildren();
        questions.forEach((question, index) => {
            const item = document.createElement("div");
            item.className = "category-item";
            item.dataset.index = index;
            item.tabIndex = 0;
            item.setAttribute("role", "button");
            const number = document.createElement("span");
            number.className = "category-number";
            number.textContent = index + 1;
            const category = document.createElement("span");
            category.textContent = question.category;
            item.append(number, category);
            categoryList.appendChild(item);
        });

        loadProgress();
        assessmentStatus.hidden = true;
        assessmentLayout.hidden = false;
        document.getElementById("saveProgress").disabled = false;
        renderQuestion();
    } catch (error) {
        assessmentStatus.textContent = error.message;
        window.SkillCareerAPI.showError(error);
    }
}

loadAssessmentQuestions();
})();

// Results page
(function () {
    if (document.documentElement.dataset.page !== 'results') return;
const PROGRESS_KEY = "skillcareer-assessment-progress";

const elements = {
    sidebar: document.getElementById("sidebar"),
    menuToggle: document.getElementById("menuToggle"),
    themeToggle: document.getElementById("themeToggle"),
    notificationBtn: document.getElementById("notificationBtn"),
    notificationPopup: document.getElementById("notificationPopup"),
    emptyResults: document.getElementById("emptyResults"),
    emptyHeading: document.getElementById("emptyHeading"),
    emptyDescription: document.getElementById("emptyDescription"),
    resultsData: document.getElementById("resultsData"),
    exportReport: document.getElementById("exportReport"),
    retakeAssessment: document.getElementById("retakeAssessment"),
    skillBars: document.getElementById("skillBars"),
    emptyBreakdown: document.getElementById("emptyBreakdown"),
    emptyInsights: document.getElementById("emptyInsights"),
    strengthInsight: document.getElementById("strengthInsight"),
    growthInsight: document.getElementById("growthInsight")
};

function showEmptyState(title, message) {
    elements.emptyHeading.textContent = title;
    elements.emptyDescription.textContent = message;
    elements.emptyResults.hidden = false;
    elements.resultsData.hidden = true;
    elements.exportReport.disabled = true;
    elements.retakeAssessment.textContent = "Take assessment";
}

function normalizeResults(value) {
    if (
        !value ||
        typeof value !== "object" ||
        !Number.isInteger(value.score) ||
        !Number.isInteger(value.totalQuestions) ||
        value.totalQuestions <= 0 ||
        value.score < 0 ||
        value.score > value.totalQuestions
    ) {
        return null;
    }

    let skills = [];

    if (Array.isArray(value.skills)) {
        skills = value.skills
            .filter(skill =>
                skill &&
                typeof skill.name === "string" &&
                skill.name.trim() &&
                Number.isFinite(skill.score) &&
                skill.score >= 0 &&
                skill.score <= 100
            )
            .map(skill => ({
                name: skill.name.trim(),
                score: Math.round(skill.score)
            }));
    }

    return {
        score: value.score,
        totalQuestions: value.totalQuestions,
        percentage: Math.round(
            (value.score / value.totalQuestions) * 100
        ),
        skills
    };
}

function renderSkills(skills) {
    elements.skillBars.replaceChildren();

    skills.forEach(skill => {
        const item = document.createElement("div");
        item.className = "skill-item";

        const info = document.createElement("div");
        info.className = "skill-info";

        const name = document.createElement("span");
        name.textContent = skill.name;

        const score = document.createElement("strong");
        score.textContent = skill.score + "%";

        info.append(name, score);

        const track = document.createElement("div");
        track.className = "skill-track";

        const fill = document.createElement("div");
        fill.className = "skill-fill";
        fill.style.width = skill.score + "%";

        track.appendChild(fill);
        item.append(info, track);
        elements.skillBars.appendChild(item);
    });

    elements.emptyBreakdown.hidden = skills.length > 0;
    elements.emptyInsights.hidden = skills.length > 0;
    elements.strengthInsight.hidden = skills.length === 0;
    elements.growthInsight.hidden = skills.length === 0;
    if (skills.length === 0) {
        return;
    }

    const highest = Math.max(...skills.map(skill => skill.score));
    const lowest = Math.min(...skills.map(skill => skill.score));

    if (highest === lowest) {
        elements.strengthInsight.hidden = true;
        elements.growthInsight.hidden = true;
        elements.emptyInsights.hidden = false;
        elements.emptyInsights.textContent =
            "Your category scores are tied, so no single strength or growth area stands out yet.";
        return;
    }

    const strongest = skills.filter(skill => skill.score === highest);
    const growthAreas = skills.filter(skill => skill.score === lowest);

    document.getElementById("strengthTitle").textContent =
        strongest.length === 1
            ? "Highest score: " + strongest[0].name
            : "Tied highest scores";
    document.getElementById("strengthDescription").textContent =
        "Your highest " + (strongest.length === 1 ? "score was " : "scores were ") +
        highest + "% in " + strongest.map(skill => skill.name).join(", ") + ".";
    document.getElementById("growthTitle").textContent =
        growthAreas.length === 1
            ? "Lowest score: " + growthAreas[0].name
            : "Tied lowest scores";
    document.getElementById("growthDescription").textContent =
        "Your lowest " + (growthAreas.length === 1 ? "score was " : "scores were ") +
        lowest + "% in " + growthAreas.map(skill => skill.name).join(", ") + ".";
}

function renderResults(result) {
    const percentage = result.percentage;

    document.getElementById("yourScore").textContent =
        percentage + "%";
    document.getElementById("circleScore").textContent =
        percentage + "%";
    document.getElementById("overallCircle")
        .style.setProperty("--score", percentage);
    document.getElementById("cohortAverage").textContent =
        "Not available";

    const heading = document.getElementById("overallHeading");
    const description = document.getElementById("overallDescription");

    if (percentage >= 80) {
        heading.textContent = "A strong score on this assessment.";
        description.textContent =
            "Keep building on what you know and use the category breakdown to choose what to practice next.";
    } else if (percentage >= 60) {
        heading.textContent = "You're building your foundation.";
        description.textContent =
            "Review the topics you missed and keep practicing to strengthen your IT skills.";
    } else {
        heading.textContent = "A useful place to start.";
        description.textContent =
            "Use this result as a guide to what you can learn next. Practice and try again when you're ready.";
    }

    document.getElementById("summaryAnswered").textContent =
        result.score + " / " + result.totalQuestions;
    document.getElementById("summaryCategories").textContent =
        result.skills.length || "Not available";
    document.getElementById("summaryStatus").textContent = "Completed";
    document.getElementById("summaryBadge").textContent = "Completed";

    renderSkills(result.skills);

    elements.emptyResults.hidden = true;
    elements.resultsData.hidden = false;
    elements.exportReport.disabled = false;
    elements.retakeAssessment.textContent = "Retake assessment";
}

async function loadResults() {
    try {
        const response = await window.SkillCareerAPI.request("results");
        if (!response.result) {
            showEmptyState(
                "No assessment results yet",
                "Complete the Core IT readiness assessment to see your score, skill breakdown, and personalized insights."
            );
            return null;
        }

        const result = normalizeResults(response.result);
        if (!result) {
            showEmptyState(
                "Saved results could not be read",
                "The saved assessment data is incomplete or invalid. Retake the assessment to create a new result."
            );
            return null;
        }

        result.attempts = response.attempts;
        renderResults(result);
        return result;
    } catch (error) {
        showEmptyState("Results could not be loaded", error.message);
        return null;
    }
}

function updateThemeButton() {
    const isDark = document.body.classList.contains("dark");
    elements.themeToggle.innerHTML = isDark
        ? '<i class="fa-regular fa-moon"></i><span>Dark</span>'
        : '<i class="fa-regular fa-sun"></i><span>Light</span>';
}

function initializeTheme() {
    try {
        if (localStorage.getItem("skillcareer-theme") === "dark") {
            document.body.classList.add("dark");
        }
    } catch (error) {
        console.error("Unable to load the saved theme:", error);
    }

    updateThemeButton();
}

let currentResult = null;

function initializeInteractions() {
    elements.exportReport.addEventListener("click", () => {
        if (currentResult) {
            window.print();
        }
    });

    elements.retakeAssessment.addEventListener("click", () => {
        if (
            currentResult &&
            !window.confirm(
                "Retake the assessment? Your current result will remain until you complete the new one."
            )
        ) {
            return;
        }

        if (currentResult) {
            try {
                localStorage.removeItem(PROGRESS_KEY);
            } catch (error) {
                console.error("Unable to clear saved assessment progress:", error);
                window.alert(
                    "Your saved progress could not be cleared. Check your browser storage settings and try again."
                );
                return;
            }
        }

        window.location.href = "Assessment.html";
    });

    elements.themeToggle.addEventListener("click", () => {
        document.body.classList.toggle("dark");
        updateThemeButton();

        try {
            localStorage.setItem(
                "skillcareer-theme",
                document.body.classList.contains("dark") ? "dark" : "light"
            );
        } catch (error) {
            console.error("Unable to save the selected theme:", error);
        }
    });

    elements.notificationBtn.addEventListener("click", event => {
        event.stopPropagation();
        elements.notificationPopup.classList.toggle("show");
    });

    elements.menuToggle.addEventListener("click", event => {
        event.stopPropagation();
        elements.sidebar.classList.toggle("open");
    });

    document.addEventListener("click", event => {
        if (!elements.notificationPopup.contains(event.target)) {
            elements.notificationPopup.classList.remove("show");
        }

        if (
            window.innerWidth <= 900 &&
            !elements.sidebar.contains(event.target) &&
            !elements.menuToggle.contains(event.target)
        ) {
            elements.sidebar.classList.remove("open");
        }
    });

    document.querySelectorAll(".nav-link").forEach(link => {
        link.addEventListener("click", () => {
            if (window.innerWidth <= 900) {
                elements.sidebar.classList.remove("open");
            }
        });
    });

    document.getElementById("signOut").addEventListener("click", event => {
        event.preventDefault();

        if (window.confirm("Are you sure you want to sign out?")) {
            window.SkillCareerAPI.logout();
        }
    });
}

initializeTheme();
initializeInteractions();
loadResults().then(result => {
    currentResult = result;
});
})();

// Career matches page
(function () {
    if (document.documentElement.dataset.page !== 'career-match') return;

/* =====================================
   CAREER DATA
===================================== */

let careerRecords = [];
let careers = Object.create(null);
let savedCareers = [];

function createCareerElement(tagName, className, text) {
    const element = document.createElement(tagName);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
}

function renderCareerCards(items) {
    careerRecords = items;
    careers = Object.create(null);
    savedCareers = [];
    careerGrid.replaceChildren();

    items.forEach(career => {
        careers[career.name] = career;
        if (career.saved) savedCareers.push(career.name);

        const card = createCareerElement("article", "career-card");
        card.dataset.name = career.name;
        card.dataset.category = career.category;
        card.dataset.match = career.match;

        const top = createCareerElement("div", "card-top");
        const icon = createCareerElement("div", "career-icon");
        icon.innerHTML = '<i class="fa-solid fa-briefcase"></i>';
        top.append(
            icon,
            createCareerElement("span", "match-badge", career.match + "% match")
        );

        const title = createCareerElement("h3", "", career.name);
        const description = createCareerElement(
            "p",
            "career-description",
            career.description
        );
        const aligned = createCareerElement("div", "aligned-section");
        aligned.appendChild(createCareerElement("span", "section-label", "YOUR ALIGNED SKILLS"));
        const skills = createCareerElement("div", "skill-tags");
        career.skills.forEach(skill => {
            skills.appendChild(createCareerElement("span", "", skill));
        });
        aligned.appendChild(skills);

        const strength = createCareerElement("div", "strength-row");
        strength.append(
            createCareerElement("span", "", "Skill to strengthen"),
            createCareerElement("strong", "", career.strength)
        );

        const actions = createCareerElement("div", "card-actions");
        const detailsButton = createCareerElement("button", "view-btn", "View details");
        detailsButton.type = "button";
        detailsButton.dataset.career = career.name;
        const saveButton = createCareerElement("button", "save-btn", "Save");
        saveButton.type = "button";
        actions.append(detailsButton, saveButton);

        const compareLabel = createCareerElement("label", "compare-option");
        const compareCheckbox = createCareerElement("input", "compare-checkbox");
        compareCheckbox.type = "checkbox";
        compareLabel.append(compareCheckbox, document.createTextNode(" Compare"));

        card.append(top, title, description, aligned, strength, actions, compareLabel);
        careerGrid.appendChild(card);
    });

    updateSavedButtons();
    filterCareers();
}


/* =====================================
   SEARCH AND FILTER
===================================== */

const searchInput = document.getElementById("searchInput");
const pathwayFilter = document.getElementById("pathwayFilter");
const sortFilter = document.getElementById("sortFilter");

const careerGrid = document.getElementById("careerGrid");
const noResults = document.getElementById("noResults");

function filterCareers() {

    const searchValue = searchInput.value.toLowerCase().trim();
    const categoryValue = pathwayFilter.value;
    const sortValue = sortFilter.value;

    let cards = Array.from(
        document.querySelectorAll(".career-card")
    );

    // SEARCH

    cards.forEach(card => {

        const name = card.dataset.name.toLowerCase();

        const description =
            card.querySelector(".career-description")
            .textContent.toLowerCase();

        const matchesSearch =
            name.includes(searchValue) ||
            description.includes(searchValue);

        const matchesCategory =
            categoryValue === "all" ||
            card.dataset.category === categoryValue;

        card.style.display =
            matchesSearch && matchesCategory ? "block" : "none";

    });

    // SORT

    cards.sort((a, b) => {

        const matchA = Number(a.dataset.match);
        const matchB = Number(b.dataset.match);

        if (sortValue === "highest") {
            return matchB - matchA;
        }

        if (sortValue === "lowest") {
            return matchA - matchB;
        }

        return a.dataset.name.localeCompare(b.dataset.name);

    });

    cards.forEach(card => careerGrid.appendChild(card));

    // NO RESULTS

    const visibleCards = cards.filter(
        card => card.style.display !== "none"
    );

    noResults.style.display = visibleCards.length === 0 ? "block" : "none";

}

searchInput.addEventListener("input", filterCareers);
pathwayFilter.addEventListener("change", filterCareers);
sortFilter.addEventListener("change", filterCareers);


/* =====================================
   SAVE CAREER
===================================== */

function updateSavedButtons() {

    document.querySelectorAll(".career-card").forEach(card => {

        const name = card.dataset.name;
        const button = card.querySelector(".save-btn");

        const saved = savedCareers.includes(name);

        button.textContent = saved ? "Saved" : "Save";

        button.classList.toggle("saved", saved);

    });

}

async function saveCareer(name) {
    const saved = !savedCareers.includes(name);
    await window.SkillCareerAPI.request("career-save", {
        method: "POST",
        body: { name, saved }
    });

    savedCareers = saved
        ? [...savedCareers, name]
        : savedCareers.filter(career => career !== name);
    const career = careers[name];
    if (career) career.saved = saved;
    updateSavedButtons();
    updateModalSaveButton();
}

careerGrid.addEventListener("click", async event => {
    const saveButton = event.target.closest(".save-btn");
    if (saveButton) {
        const card = saveButton.closest(".career-card");
        try {
            await saveCareer(card.dataset.name);
        } catch (error) {
            window.SkillCareerAPI.showError(error);
        }
        return;
    }

    const detailsButton = event.target.closest(".view-btn");
    if (detailsButton) openCareerDetails(detailsButton.dataset.career);
});

careerGrid.addEventListener("change", event => {
    const checkbox = event.target.closest(".compare-checkbox");
    if (!checkbox) return;

    const name = checkbox.closest(".career-card").dataset.name;
    if (checkbox.checked) {
        if (selectedCareers.length >= 3) {
            checkbox.checked = false;
            alert("You can compare up to 3 careers at a time.");
            return;
        }
        selectedCareers.push(name);
    } else {
        selectedCareers = selectedCareers.filter(career => career !== name);
    }
    updateCompareBar();
});

/* =====================================
   CAREER DETAILS MODAL
===================================== */
const detailsModal = document.getElementById("detailsModal");

const modalTitle = document.getElementById("modalTitle");
const modalMatch = document.getElementById("modalMatch");
const modalDescription = document.getElementById("modalDescription");
const modalSkills = document.getElementById("modalSkills");
const modalStrength = document.getElementById("modalStrength");
const modalSave = document.getElementById("modalSave");

let selectedCareer = null;

function openCareerDetails(name) {

    const career = careers[name];

    if (!career) return;

    selectedCareer = name;

    modalTitle.textContent = name;

    modalMatch.textContent = career.match + "% match";

    modalDescription.textContent = career.description;

    modalStrength.textContent = career.strength;

    modalSkills.innerHTML = "";

    career.skills.forEach(skill => {

        const tag = document.createElement("span");

        tag.textContent = skill;

        modalSkills.appendChild(tag);

    });

    modalSave.textContent =
        savedCareers.includes(name) ? "Remove saved career" : "Save career";

    detailsModal.classList.add("show");

}

function updateModalSaveButton() {
    if (!selectedCareer) return;
    modalSave.textContent = savedCareers.includes(selectedCareer)
        ? "Remove saved career"
        : "Save career";
}

modalSave.addEventListener("click", async function() {
    if (!selectedCareer) return;
    try {
        await saveCareer(selectedCareer);
    } catch (error) {
        window.SkillCareerAPI.showError(error);
    }
});

document.getElementById("closeModal")
    .addEventListener("click", () => {

        detailsModal.classList.remove("show");

    });


/* =====================================
   COMPARE CAREERS
===================================== */

const compareBar = document.getElementById("compareBar");
const compareCount = document.getElementById("compareCount");

const compareModal = document.getElementById("compareModal");

const compareContent = document.getElementById("compareContent");

let selectedCareers = [];

function updateCompareBar() {

    compareCount.textContent =
        `${selectedCareers.length} careers selected`;

    compareBar.classList.toggle(
        "show",
        selectedCareers.length > 0
    );

}


document.getElementById("compareBtn")
    .addEventListener("click", function() {

        if (selectedCareers.length < 2) {

            alert("Please select at least 2 careers to compare.");

            return;

        }

        compareContent.innerHTML = "";

        selectedCareers.forEach(name => {

            const career = careers[name];
            if (!career) return;

            const item = document.createElement("div");

            item.className = "compare-item";

            const title = document.createElement("h3");
            title.textContent = name;

            const match = document.createElement("p");
            match.textContent = `Match: ${career.match}%`;

            const skills = document.createElement("p");
            skills.textContent =
                `Skills: ${career.skills.join(", ")}`;

            const strength = document.createElement("p");
            strength.textContent =
                `Skill to strengthen: ${career.strength}`;

            item.append(title, match, skills, strength);

            compareContent.appendChild(item);

        });

        compareModal.classList.add("show");

    });


document.getElementById("clearCompare")
    .addEventListener("click", function() {

        selectedCareers = [];

        document.querySelectorAll(".compare-checkbox").forEach(checkbox => {
            checkbox.checked = false;
        });

        updateCompareBar();

    });


document.getElementById("closeCompareModal")
    .addEventListener("click", function() {

        compareModal.classList.remove("show");

    });


/* =====================================
   CLOSE MODALS
===================================== */

[detailsModal, compareModal].forEach(modal => {

    modal.addEventListener("click", function(event) {

        if (event.target === modal) {

            modal.classList.remove("show");

        }

    });

});

document.addEventListener("keydown", function(event) {

    if (event.key === "Escape") {

        detailsModal.classList.remove("show");

        compareModal.classList.remove("show");

    }

});


/* =====================================
   DARK / LIGHT MODE
===================================== */

const themeToggle = document.getElementById("themeToggle");

const savedTheme = localStorage.getItem("skillcareer-theme");

if (savedTheme === "dark") {

    document.body.classList.add("dark");

}

function updateThemeButton() {

    const isDark = document.body.classList.contains("dark");

    themeToggle.innerHTML = isDark
        ? '<i class="fa-regular fa-moon"></i><span>Dark</span>'
        : '<i class="fa-regular fa-sun"></i><span>Light</span>';

}

updateThemeButton();

themeToggle.addEventListener("click", function() {

    document.body.classList.toggle("dark");

    const theme = document.body.classList.contains("dark")
        ? "dark"
        : "light";

    localStorage.setItem("skillcareer-theme", theme);

    updateThemeButton();

});


/* =====================================
   NOTIFICATIONS
===================================== */

const notificationBtn =
    document.getElementById("notificationBtn");

const notificationPopup =
    document.getElementById("notificationPopup");

notificationBtn.addEventListener("click", function(event) {

    event.stopPropagation();

    notificationPopup.classList.toggle("show");

});

document.addEventListener("click", function(event) {

    if (
        !notificationPopup.contains(event.target) &&
        !notificationBtn.contains(event.target)
    ) {

        notificationPopup.classList.remove("show");

    }

});


/* =====================================
   MOBILE SIDEBAR
===================================== */

const sidebar = document.getElementById("sidebar");

const menuToggle = document.getElementById("menuToggle");

menuToggle.addEventListener("click", function(event) {

    event.stopPropagation();

    sidebar.classList.toggle("open");

});

document.addEventListener("click", function(event) {

    if (
        window.innerWidth <= 900 &&
        !sidebar.contains(event.target) &&
        !menuToggle.contains(event.target)
    ) {

        sidebar.classList.remove("open");

    }

});

document.querySelectorAll(".nav-link").forEach(link => {

    link.addEventListener("click", function() {

        if (window.innerWidth <= 900) {

            sidebar.classList.remove("open");

        }

    });

});


/* =====================================
   SIGN OUT
===================================== */

document.getElementById("signOut")
    .addEventListener("click", function(event) {

        event.preventDefault();

        const confirmLogout = confirm(
            "Are you sure you want to sign out?"
        );

        if (confirmLogout) {

            window.SkillCareerAPI.logout();

        }

    });


/* =====================================
   INITIALIZE
===================================== */

updateCompareBar();
careerGrid.replaceChildren();
window.SkillCareerAPI.request("careers")
    .then(response => renderCareerCards(response.items))
    .catch(error => {
        noResults.textContent = error.message;
        noResults.style.display = "block";
        window.SkillCareerAPI.showError(error);
    });
})();

// Roadmap page
(function () {
    if (document.documentElement.dataset.page !== 'roadmap') return;

/* ==============================
   USER INFORMATION
============================== */

let goals = [];


/* ==============================
   DISPLAY GOALS
============================== */

const goalsContainer =
    document.getElementById("goalsContainer");

const emptyState =
    document.getElementById("emptyState");


function renderGoals() {

    goalsContainer.innerHTML = "";

    goals.forEach(goal => {

        const card = document.createElement("div");

        card.className = goal.completed
            ? "goal-card completed"
            : "goal-card";

        card.dataset.id = goal.id;

        card.innerHTML = `

            <div class="goal-check">
                ${goal.completed
                    ? '<i class="fa-solid fa-check"></i>'
                    : ''
                }
            </div>

            <div class="goal-details">

                <span class="week-label">
                    Week ${goal.week}
                </span>

                <h3>${escapeHTML(goal.title)}</h3>

                <p>
                    ${escapeHTML(goal.duration)}
                    ·
                    ${escapeHTML(goal.type)}
                </p>

            </div>

            <div class="goal-actions">

                <span class="status ${
                    goal.completed
                    ? "completed-status"
                    : "progress-status"
                }">

                    ${goal.completed
                        ? "Completed"
                        : "In progress"
                    }

                </span>

                <button
                    class="${goal.completed ? "done-btn" : "mark-btn"}"
                    data-action="complete"
                    ${goal.completed ? "disabled" : ""}
                >

                    ${goal.completed
                        ? "Done"
                        : "Mark complete"
                    }

                </button>

            </div>

        `;

        goalsContainer.appendChild(card);

    });

    emptyState.style.display =
        goals.length === 0 ? "block" : "none";

    updateProgress();

}


/* Prevent HTML injection in user-entered goals */
function escapeHTML(value) {

    return String(value).replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);

}


/* ==============================
   UPDATE PROGRESS
============================== */

function updateProgress() {

    const total = goals.length;

    const completed = goals.filter(
        goal => goal.completed
    ).length;

    const percentage = total === 0
        ? 0
        : Math.round((completed / total) * 100);

    document.getElementById("progressPercent")
        .textContent = percentage + "%";

    document.getElementById("completedGoals")
        .textContent = `${completed} of ${total} goals completed`;

    const circle = document.getElementById("progressCircle");

    circle.style.background = `
        conic-gradient(
            #cbb0ff ${percentage}%,
            rgba(255,255,255,0.15) ${percentage}%
        )
    `;

    // Update progress description

    const progressText = document.querySelector(".progress-info p");

    if (total === 0) {

        progressText.textContent =
            "Add your first learning goal to begin your roadmap.";

    } else if (percentage === 100) {

        progressText.textContent =
            "Congratulations! You completed all your learning goals.";

    } else {

        progressText.textContent =
            `Complete ${total - completed} more goals to reach your next milestone.`;

    }

}


/* ==============================
   MARK GOAL AS COMPLETE
============================== */

goalsContainer.addEventListener("click", async function(event) {
    const button = event.target.closest(
        '[data-action="complete"]'
    );

    if (!button) return;

    const card = button.closest(".goal-card");

    const id = Number(card.dataset.id);

    const goal = goals.find(item => item.id === id);

    if (!goal || goal.completed) return;

    try {
        await window.SkillCareerAPI.request("roadmap", {
            method: "PUT",
            body: { id, completed: true }
        });
        goal.completed = true;
        renderGoals();
    } catch (error) {
        window.SkillCareerAPI.showError(error);
    }

});


/* ==============================
   ADD NEW GOAL
============================== */

const goalModal = document.getElementById("goalModal");

const addGoalBtn = document.getElementById("addGoalBtn");

const closeModal = document.getElementById("closeModal");

const goalForm = document.getElementById("goalForm");


function openModal() {

    goalModal.classList.add("show");

    document.getElementById("goalTitle").focus();

}

function hideModal() {

    goalModal.classList.remove("show");

    goalForm.reset();

}

addGoalBtn.addEventListener("click", openModal);

closeModal.addEventListener("click", hideModal);


goalForm.addEventListener("submit", async function(event) {

    event.preventDefault();

    const title = document.getElementById("goalTitle")
        .value.trim();

    const week = Number(
        document.getElementById("goalWeek").value
    );

    const duration = document.getElementById("goalDuration")
        .value.trim();

    const type = document.getElementById("goalType").value;

    if (!title || !duration) return;

    try {
        const response = await window.SkillCareerAPI.request("roadmap", {
            method: "POST",
            body: { week, title, duration, type }
        });
        goals.push({
            id: response.id,
            week,
            title,
            duration,
            type,
            completed: false
        });
        renderGoals();
        hideModal();
    } catch (error) {
        window.SkillCareerAPI.showError(error);
    }

});


/* ==============================
   RESET PROGRESS
============================== */

document.getElementById("resetProgress")
    .addEventListener("click", async function() {

        const confirmReset = confirm(
            "Are you sure you want to reset your roadmap progress?"
        );

        if (!confirmReset) return;

        try {
            await window.SkillCareerAPI.request("roadmap-reset", {
                method: "POST",
                body: {}
            });
            const response = await window.SkillCareerAPI.request("roadmap");
            goals = response.items;
            renderGoals();
            alert("Your roadmap progress has been reset.");
        } catch (error) {
            window.SkillCareerAPI.showError(error);
        }

    });


/* ==============================
   DARK / LIGHT MODE
============================== */

const themeToggle =
    document.getElementById("themeToggle");

let currentTheme =
    localStorage.getItem("skillcareer-theme") || "light";


function applyTheme() {

    document.body.classList.toggle(
        "dark",
        currentTheme === "dark"
    );

    themeToggle.innerHTML =
        currentTheme === "dark"
        ? '<i class="fa-regular fa-moon"></i><span>Dark</span>'
        : '<i class="fa-regular fa-sun"></i><span>Light</span>';

}

applyTheme();


themeToggle.addEventListener("click", function() {

    currentTheme =
        currentTheme === "light" ? "dark" : "light";

    localStorage.setItem(
        "skillcareer-theme",
        currentTheme
    );

    applyTheme();

});


/* ==============================
   NOTIFICATIONS
============================== */

document.getElementById("notificationBtn")
    .addEventListener("click", function() {

        alert("You're all caught up with your notifications!");

    });


/* ==============================
   MOBILE SIDEBAR
============================== */

const sidebar = document.getElementById("sidebar");

const menuToggle = document.getElementById("menuToggle");

menuToggle.addEventListener("click", function(event) {

    event.stopPropagation();

    sidebar.classList.toggle("open");

});


document.addEventListener("click", function(event) {

    if (
        window.innerWidth <= 900 &&
        !sidebar.contains(event.target) &&
        !menuToggle.contains(event.target)
    ) {

        sidebar.classList.remove("open");

    }

});


document.querySelectorAll(".nav-link").forEach(link => {

    link.addEventListener("click", function() {

        if (window.innerWidth <= 900) {

            sidebar.classList.remove("open");

        }

    });

});


/* ==============================
   SIGN OUT
============================== */

document.getElementById("signOut")
    .addEventListener("click", function(event) {

        event.preventDefault();

        const confirmLogout = confirm(
            "Are you sure you want to sign out?"
        );

        if (confirmLogout) {

            window.SkillCareerAPI.logout();

        }

    });


/* ==============================
   CLOSE MODAL
============================== */

goalModal.addEventListener("click", function(event) {

    if (event.target === goalModal) {

        hideModal();

    }

});

document.addEventListener("keydown", function(event) {

    if (event.key === "Escape") {

        hideModal();

    }

});


/* ==============================
   INITIALIZE
============================== */

goalsContainer.replaceChildren();
window.SkillCareerAPI.request("roadmap")
    .then(response => {
        goals = response.items;
        renderGoals();
    })
    .catch(error => {
        emptyState.textContent = error.message;
        emptyState.style.display = "block";
        window.SkillCareerAPI.showError(error);
    });
})();

// Resources page
(function () {
    if (document.documentElement.dataset.page !== 'resource') return;

/* ==============================
   USER INFORMATION
============================== */

/* ==============================
   SEARCH RESOURCES
============================== */

const searchInput = document.getElementById("searchInput");

const categoryFilter = document.getElementById("categoryFilter");

const resourcesGrid = document.getElementById("resourcesGrid");
const noResults = document.getElementById("noResults");

let resources = [];
let bookmarks = [];

function renderResources(items) {
    resources = items;
    bookmarks = items.filter(item => item.saved).map(item => item.title);
    resourcesGrid.replaceChildren();

    items.forEach(resource => {
        const card = document.createElement("article");
        card.className = "resource-card";
        card.dataset.category = resource.category;
        card.dataset.title = resource.title;

        const icon = document.createElement("div");
        icon.className = "resource-icon";
        icon.innerHTML = '<i class="fa-regular fa-message"></i>';

        const details = document.createElement("div");
        details.className = "resource-details";
        const category = document.createElement("span");
        category.className = "resource-category";
        category.textContent = resource.category;
        const title = document.createElement("h3");
        title.textContent = resource.title;
        const description = document.createElement("p");
        description.textContent = resource.description;
        details.append(category, title, description);

        const actions = document.createElement("div");
        actions.className = "resource-actions";
        const bookmark = document.createElement("button");
        bookmark.type = "button";
        bookmark.className = "bookmark-btn";
        const link = document.createElement("a");
        link.className = "open-btn";
        link.href = resource.url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = "Open resource";
        actions.append(bookmark, link);
        card.append(icon, details, actions);
        resourcesGrid.appendChild(card);
    });

    updateBookmarks();
    filterResources();
}

function filterResources() {

    const searchValue = searchInput.value.toLowerCase().trim();

    const selectedCategory = categoryFilter.value;

    let visibleCount = 0;

    resourcesGrid.querySelectorAll(".resource-card").forEach(card => {

        const title = card.dataset.title.toLowerCase();

        const description = card.textContent.toLowerCase();

        const category = card.dataset.category;

        const matchesSearch =
            title.includes(searchValue) ||
            description.includes(searchValue);

        const matchesCategory =
            selectedCategory === "all" ||
            category === selectedCategory;

        if (matchesSearch && matchesCategory) {

            card.style.display = "flex";

            visibleCount++;

        } else {

            card.style.display = "none";

        }

    });

    noResults.style.display =
        visibleCount === 0 ? "block" : "none";

}

searchInput.addEventListener("input", filterResources);

categoryFilter.addEventListener("change", filterResources);


/* ==============================
   BOOKMARK RESOURCES
============================== */

function updateBookmarks() {
    resourcesGrid.querySelectorAll(".resource-card").forEach(card => {
        const title = card.dataset.title;
        const button = card.querySelector(".bookmark-btn");
        const isSaved = bookmarks.includes(title);
        button.classList.toggle("saved", isSaved);
        button.innerHTML = isSaved
            ? '<i class="fa-solid fa-bookmark"></i> Saved'
            : '<i class="fa-regular fa-bookmark"></i> Bookmark';
    });
}

resourcesGrid.addEventListener("click", async event => {
    const button = event.target.closest(".bookmark-btn");
    if (!button) return;
    const title = button.closest(".resource-card").dataset.title;
    const saved = !bookmarks.includes(title);
    try {
        await window.SkillCareerAPI.request("resource-bookmark", {
            method: "POST",
            body: { title, saved }
        });
        bookmarks = saved
            ? [...bookmarks, title]
            : bookmarks.filter(item => item !== title);
        updateBookmarks();
    } catch (error) {
        window.SkillCareerAPI.showError(error);
    }
});


/* ==============================
   DARK / LIGHT MODE
============================== */

const themeToggle = document.getElementById("themeToggle");

let currentTheme =
    localStorage.getItem("skillcareer-theme") || "light";


function applyTheme() {

    document.body.classList.toggle(
        "dark",
        currentTheme === "dark"
    );

    themeToggle.innerHTML =
        currentTheme === "dark"
        ? '<i class="fa-regular fa-moon"></i><span>Dark</span>'
        : '<i class="fa-regular fa-sun"></i><span>Light</span>';

}

applyTheme();


themeToggle.addEventListener("click", function() {

    currentTheme =
        currentTheme === "light" ? "dark" : "light";

    localStorage.setItem(
        "skillcareer-theme",
        currentTheme
    );

    applyTheme();

});


/* ==============================
   NOTIFICATIONS
============================== */

document.getElementById("notificationBtn")
    .addEventListener("click", function() {

        alert("You're all caught up with your notifications!");

    });


/* ==============================
   MOBILE SIDEBAR
============================== */

const sidebar = document.getElementById("sidebar");

const menuToggle = document.getElementById("menuToggle");

menuToggle.addEventListener("click", function(event) {

    event.stopPropagation();

    sidebar.classList.toggle("open");

});


document.addEventListener("click", function(event) {

    if (
        window.innerWidth <= 900 &&
        !sidebar.contains(event.target) &&
        !menuToggle.contains(event.target)
    ) {

        sidebar.classList.remove("open");

    }

});


document.querySelectorAll(".nav-link").forEach(link => {

    link.addEventListener("click", function() {

        if (window.innerWidth <= 900) {

            sidebar.classList.remove("open");

        }

    });

});


/* ==============================
   SIGN OUT
============================== */

document.getElementById("signOut")
    .addEventListener("click", function(event) {

        event.preventDefault();

        const confirmLogout = confirm(
            "Are you sure you want to sign out?"
        );

        if (confirmLogout) {

            window.SkillCareerAPI.logout();

        }

    });


/* ==============================
   INITIALIZE
============================== */

resourcesGrid.replaceChildren();
window.SkillCareerAPI.request("resources")
    .then(response => renderResources(response.items))
    .catch(error => {
        noResults.textContent = error.message;
        noResults.style.display = "block";
        window.SkillCareerAPI.showError(error);
    });
})();

// Profile page
(function () {
    if (document.documentElement.dataset.page !== 'profile') return;

/* =========================
   USER INFORMATION
========================= */

const user = {
    name: "User",
    studentId: "2023-01482",
    email: "you@example.com",
    course: "BS Information Technology",
    year: "3rd Year"
};

function updateUserDisplay() {
    const initial = user.name.charAt(0).toUpperCase();
    document.getElementById("sidebarName").textContent = user.name;
    document.getElementById("profileName").textContent = user.name;
    document.getElementById("fullName").value = user.name;
    document.getElementById("studentId").value = user.studentId;
    document.getElementById("email").value = user.email;
    document.getElementById("profileCourse").textContent = user.course;
    document.getElementById("sidebarCourse").textContent =
        user.course + " · " + user.year;
    document.getElementById("profileAvatar").textContent = initial;
    document.getElementById("sidebarAvatar").textContent = initial;
    document.getElementById("topAvatar").textContent = initial;
    document.getElementById("yearLevel").value = user.year;
}

function updateProfileFeedback(message, isError) {
    const feedback = document.getElementById("profileFeedback");
    feedback.textContent = message;
    feedback.hidden = !message;
    feedback.classList.toggle("error", Boolean(isError));
}

async function loadProfile() {
    try {
        const [profile, results, careers, roadmap, history] = await Promise.all([
            window.SkillCareerAPI.request("profile"),
            window.SkillCareerAPI.request("results"),
            window.SkillCareerAPI.request("careers"),
            window.SkillCareerAPI.request("roadmap"),
            window.SkillCareerAPI.request("assessment-history")
        ]);
        user.name = profile.user.fullName;
        user.studentId = profile.user.studentId;
        user.email = profile.user.email;
        user.course = profile.user.course;
        user.year = profile.user.yearLevel;
        updateUserDisplay();
        document.getElementById("assessmentCount").textContent = results.attempts;
        document.getElementById("savedCount").textContent =
            careers.items.filter(career => career.saved).length;
        const completed = roadmap.items.filter(goal => goal.completed).length;
        const progress = roadmap.items.length
            ? Math.round((completed / roadmap.items.length) * 100)
            : 0;
        document.getElementById("roadmapProgress").textContent = progress + "%";

        const historyBody = document.querySelector(".history-card tbody");
        historyBody.replaceChildren();
        if (history.items.length === 0) {
            const row = document.createElement("tr");
            const cell = document.createElement("td");
            cell.colSpan = 4;
            cell.textContent = "No assessment results yet.";
            row.appendChild(cell);
            historyBody.appendChild(row);
        } else {
            history.items.forEach(item => {
                const row = document.createElement("tr");
                const date = new Date(item.completedAt);
                const values = [
                    "Core IT Readiness",
                    Number.isNaN(date.getTime()) ? item.completedAt : date.toLocaleDateString(),
                    item.percentage + "%",
                    "Completed"
                ];
                values.forEach((value, index) => {
                    const cell = document.createElement("td");
                    if (index === 2) {
                        const score = document.createElement("strong");
                        score.textContent = value;
                        cell.appendChild(score);
                    } else {
                        cell.textContent = value;
                    }
                    if (index === 3) cell.className = "completed";
                    row.appendChild(cell);
                });
                historyBody.appendChild(row);
            });
        }
    } catch (error) {
        updateProfileFeedback(error.message, true);
        window.SkillCareerAPI.showError(error);
    }
}


/* =========================
   EDIT PROFILE
========================= */

const editProfileBtn = document.getElementById("editProfileBtn");

const profileForm = document.getElementById("profileForm");

const formActions = document.getElementById("formActions");

const profileInputs = [
    document.getElementById("fullName"),
    document.getElementById("email"),
    document.getElementById("yearLevel")
];

let originalProfile = {};

function saveOriginalProfile() {

    originalProfile = {
        name: document.getElementById("fullName").value,
        email: document.getElementById("email").value,
        year: document.getElementById("yearLevel").value
    };

}

function setEditMode(enabled) {

    profileInputs.forEach(input => {
        input.disabled = !enabled;
    });

    formActions.classList.toggle("show", enabled);

    editProfileBtn.style.display = enabled ? "none" : "block";

}

editProfileBtn.addEventListener("click", function() {

    saveOriginalProfile();

    setEditMode(true);

});


/* =========================
   CANCEL EDIT
========================= */

document.getElementById("cancelEdit")
    .addEventListener("click", function() {

        document.getElementById("fullName").value =
            originalProfile.name;

        document.getElementById("email").value =
            originalProfile.email;

        document.getElementById("yearLevel").value =
            originalProfile.year;

        setEditMode(false);

    });


/* =========================
   SAVE PROFILE
========================= */

profileForm.addEventListener("submit", async function(event) {
    event.preventDefault();

    const name = document.getElementById("fullName").value.trim();

    const email = document.getElementById("email").value.trim();

    const year = document.getElementById("yearLevel").value;

    if (!name || !email) {

        alert("Please complete all required fields.");

        return;

    }

    try {
        const response = await window.SkillCareerAPI.request("profile", {
            method: "PUT",
            body: { fullName: name, email, yearLevel: year }
        });
        user.name = response.user.fullName;
        user.studentId = response.user.studentId;
        user.email = response.user.email;
        user.course = response.user.course;
        user.year = response.user.yearLevel;
        updateUserDisplay();
        setEditMode(false);
        updateProfileFeedback("Profile updated successfully.", false);
    } catch (error) {
        updateProfileFeedback(error.message, true);
        window.SkillCareerAPI.showError(error);
    }
});


/* =========================
   CHANGE PASSWORD MODAL
========================= */

const passwordModal = document.getElementById("passwordModal");

document.getElementById("changePasswordBtn")
    .addEventListener("click", function() {

        passwordModal.classList.add("show");

    });

document.getElementById("closePasswordModal")
    .addEventListener("click", function() {

        passwordModal.classList.remove("show");

    });

passwordModal.addEventListener("click", function(event) {

    if (event.target === passwordModal) {

        passwordModal.classList.remove("show");

    }

});


/* =========================
   PASSWORD FORM
========================= */

document.getElementById("passwordForm")
    .addEventListener("submit", async function(event) {

        event.preventDefault();

        const current = document.getElementById("currentPassword").value;

        const newPass = document.getElementById("newPassword").value;

        const confirmPass = document.getElementById("confirmPassword").value;

        if (newPass.length < 8) {

            alert("Password must have at least 8 characters.");

            return;

        }

        if (newPass !== confirmPass) {

            alert("New passwords do not match.");

            return;

        }

        if (current === newPass) {

            alert("Your new password must be different.");

            return;

        }

        try {
            await window.SkillCareerAPI.request("change-password", {
                method: "POST",
                body: { currentPassword: current, newPassword: newPass }
            });
            this.reset();
            passwordModal.classList.remove("show");
            updateProfileFeedback("Password updated successfully.", false);
        } catch (error) {
            updateProfileFeedback(error.message, true);
            window.SkillCareerAPI.showError(error);
        }

    });


/* =========================
   DARK / LIGHT MODE
========================= */

loadProfile();

const themeToggle = document.getElementById("themeToggle");

let currentTheme =
    localStorage.getItem("skillcareer-theme") || "light";

function applyTheme() {

    document.body.classList.toggle(
        "dark",
        currentTheme === "dark"
    );

    themeToggle.innerHTML =
        currentTheme === "dark"
        ? '<i class="fa-regular fa-moon"></i><span>Dark</span>'
        : '<i class="fa-regular fa-sun"></i><span>Light</span>';

}

applyTheme();

themeToggle.addEventListener("click", function() {

    currentTheme =
        currentTheme === "light" ? "dark" : "light";

    localStorage.setItem("skillcareer-theme", currentTheme);

    applyTheme();

});


/* =========================
   NOTIFICATIONS
========================= */

document.getElementById("notificationBtn")
    .addEventListener("click", function() {

        alert("You're all caught up with your notifications!");

    });


/* =========================
   MOBILE SIDEBAR
========================= */

const sidebar = document.getElementById("sidebar");

const menuToggle = document.getElementById("menuToggle");

menuToggle.addEventListener("click", function(event) {

    event.stopPropagation();

    sidebar.classList.toggle("open");

});

document.addEventListener("click", function(event) {

    if (
        window.innerWidth <= 900 &&
        !sidebar.contains(event.target) &&
        !menuToggle.contains(event.target)
    ) {

        sidebar.classList.remove("open");

    }

});


/* =========================
   SIGN OUT
========================= */

document.getElementById("signOut")
    .addEventListener("click", function(event) {

        event.preventDefault();

        const confirmLogout = confirm(
            "Are you sure you want to sign out?"
        );

        if (confirmLogout) {

            window.location.href = "Login.html";

        }

    });
})();



