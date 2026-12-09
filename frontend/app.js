const API_BASE =
  window.location.hostname === "localhost" ||
  window.location.hostname === "127.0.0.1"
    ? "http://127.0.0.1:8000"
    : "https://clinicapp-api.onrender.com";

let currentUser = null;
let doctors = [];
let patients = [];
let allAppointments = [];


// =====================================================
// INITIALIZATION
// =====================================================

document.addEventListener("DOMContentLoaded", async () => {

    updateDate();

    setToday("bookingDate");
    setToday("staffBookingDate");
    setToday("doctorScheduleDate");

    // Load basic data required by the UI
    await Promise.all([
        loadDoctors(),
        loadPatients()
    ]);

    // Doctor schedule date change
    const doctorScheduleDate =
        getElement("doctorScheduleDate");

    if (doctorScheduleDate) {
        doctorScheduleDate.addEventListener(
            "change",
            async () => {
                console.log(
                    "Doctor schedule date changed:",
                    doctorScheduleDate.value
                );

                await loadDoctorSchedule();
            }
        );
    }
});


// =====================================================
// COMMON HELPERS
// =====================================================

function getElement(id) {
    return document.getElementById(id);
}

function getValue(id) {
    return getElement(id)?.value?.trim() || "";
}

function setText(id, value) {
    const element = getElement(id);

    if (element) {
        element.textContent = value ?? "";
    }
}

function escapeHTML(value) {
    return String(value ?? "").replace(
        /[&<>"']/g,
        char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[char]
    );
}

function normalizeStatus(status) {
    return String(status || "").toLowerCase();
}

function normalizeVisitType(type) {

    const value = String(type || "")
        .toLowerCase()
        .replaceAll("-", "_");

    if (
        ["follow_up", "followup"].includes(value)
    ) {
        return "follow_up";
    }

    return "new";
}

function formatVisitType(type) {

    return normalizeVisitType(type) === "follow_up"
        ? "Follow-up"
        : "Consultation";
}

function getDoctorName(doctorId) {

    const doctor = doctors.find(
        d => d.doctor_id === doctorId
    );

    return doctor?.name ||
        doctorId ||
        "Unknown doctor";
}

function getPatientName(patientId) {

    const patient = patients.find(
        p => p.patient_id === patientId
    );

    return patient?.name ||
        patientId ||
        "Unknown patient";
}

function getPatientMobile(patientId) {

    const patient = patients.find(
        p => p.patient_id === patientId
    );

    return patient?.mobile || "";
}

function getSpeciality(doctorId) {

    const doctor = doctors.find(
        d => d.doctor_id === doctorId
    );

    const specialities =
        doctor?.specialities || [];

    return Array.isArray(specialities)
        ? specialities[0] || ""
        : String(specialities)
            .split(";")[0]
            .trim();
}


// =====================================================
// DATE
// =====================================================

function updateDate() {

    const element =
        getElement("currentDate");

    if (!element) return;

    element.textContent =
        new Date().toLocaleDateString(
            "en-IN",
            {
                weekday: "long",
                day: "numeric",
                month: "long",
                year: "numeric"
            }
        );
}

function setToday(elementId) {

    const input =
        getElement(elementId);

    if (!input) return;

    const today =
        new Date();

    const year =
        today.getFullYear();

    const month =
        String(
            today.getMonth() + 1
        ).padStart(2, "0");

    const day =
        String(
            today.getDate()
        ).padStart(2, "0");

    input.value =
        `${year}-${month}-${day}`;
}


// =====================================================
// API HELPER
// =====================================================

async function apiRequest(
    url,
    options = {}
) {

    let response;

    try {

        response = await fetch(
            `${API_BASE}${url}`,
            {
                ...options,

                headers: {
                    ...(options.body
                        ? {
                            "Content-Type":
                                "application/json"
                        }
                        : {}),

                    ...(options.headers || {})
                }
            }
        );

    } catch (error) {

        console.error(
            "Network error:",
            error
        );

        showToast(
            "Cannot connect to the backend. Check that FastAPI is running on port 8000.",
            true
        );

        throw error;
    }

    const responseText =
        await response.text();

    let data = {};

    if (responseText) {

        try {

            data =
                JSON.parse(
                    responseText
                );

        } catch {

            data = {
                detail:
                    responseText
            };
        }
    }

    if (!response.ok) {

        const message =
            data.detail ||
            data.message ||
            `Request failed (${response.status})`;

        showToast(
            message,
            true
        );

        throw new Error(
            message
        );
    }

    return data;
}

function queryString(params) {

    const search =
        new URLSearchParams();

    Object.entries(params)
        .forEach(
            ([key, value]) => {

                if (
                    value !== undefined &&
                    value !== null &&
                    value !== ""
                ) {
                    search.append(
                        key,
                        value
                    );
                }
            }
        );

    return search.toString();
}


// =====================================================
// LOAD DOCTORS
// =====================================================

async function loadDoctors() {

    try {

        const data =
            await apiRequest(
                "/doctors/"
            );

        doctors =
            Array.isArray(data)
                ? data
                : [];

        populateDoctorSelects();

    } catch (error) {

        console.error(
            "Unable to load doctors:",
            error
        );
    }
}

function populateDoctorSelects() {

    const selectIds = [
        "doctorSelect",
        "bookingDoctor",
        "staffBookingDoctor",
        "staffDoctorFilter"
    ];

    selectIds.forEach(id => {

        const select =
            getElement(id);

        if (!select) return;

        const isFilter =
            id === "staffDoctorFilter";

        select.innerHTML =
            isFilter
                ? '<option value="">All Doctors</option>'
                : '<option value="">Select doctor</option>';

        doctors.forEach(doctor => {

            const option =
                document.createElement(
                    "option"
                );

            option.value =
                doctor.doctor_id;

            option.textContent =
                doctor.name;

            select.appendChild(
                option
            );
        });
    });
}


// =====================================================
// LOAD PATIENTS
// =====================================================

async function loadPatients() {

    try {

        const data =
            await apiRequest(
                "/patients/"
            );

        patients =
            Array.isArray(data)
                ? data
                : [];

        console.log(
            `Loaded ${patients.length} patients`
        );

    } catch (error) {

        console.error(
            "Unable to load patients:",
            error
        );

        patients = [];
    }
}


// =====================================================
// ROLE SELECTION
// =====================================================

function selectRole(role) {

    document.querySelectorAll(
        ".role-card"
    ).forEach(card => {

        card.classList.remove(
            "active"
        );
    });

    const selectedCard =
        document.querySelector(
            `[data-role="${role}"]`
        );

    selectedCard?.classList.add(
        "active"
    );

    [
        "patient",
        "doctor",
        "staff"
    ].forEach(item => {

        const section =
            getElement(
                `${item}Login`
            );

        section?.classList.toggle(
            "hidden",
            item !== role
        );
    });

    const error =
        getElement("loginError");

    if (error) {

        error.style.display =
            "none";

        error.textContent =
            "";
    }
}


// =====================================================
// PATIENT LOGIN
// =====================================================

async function patientLogin() {

    const name =
        getValue("patientName");

    const mobile =
        getValue("patientMobile");

    if (!name || !mobile) {

        showLoginError(
            "Please enter your name and mobile number."
        );

        return;
    }

    if (!/^[0-9]{10}$/.test(mobile)) {

        showLoginError(
            "Please enter a valid 10-digit mobile number."
        );

        return;
    }

    try {

        const params =
            queryString({
                name,
                mobile
            });

        const data =
            await apiRequest(
                `/auth/patient/login?${params}`,
                {
                    method: "POST"
                }
            );

        if (!data.patient_id) {

            throw new Error(
                "Patient login response is missing patient_id."
            );
        }

        currentUser = {
            ...data,
            name:
                data.name || name,
            role: "patient"
        };

        await loadPatients();

        openPatientDashboard();

    } catch (error) {

        console.error(
            "Patient login failed:",
            error
        );

        showLoginError(
            error.message
        );
    }
}


// =====================================================
// DOCTOR LOGIN
// =====================================================

async function doctorLogin() {

    const doctorId =
        getValue("doctorSelect");

    if (!doctorId) {

        showLoginError(
            "Please select your doctor."
        );

        return;
    }

    try {

        const params =
            queryString({
                doctor_id:
                    doctorId
            });

        const data =
            await apiRequest(
                `/auth/doctor/login?${params}`,
                {
                    method: "POST"
                }
            );

        currentUser = {
            ...data,

            doctor_id:
                data.doctor_id ||
                doctorId,

            name:
                data.name ||
                getDoctorName(
                    doctorId
                ),

            role: "doctor"
        };

        await loadPatients();

        openDoctorDashboard();

    } catch (error) {

        console.error(
            "Doctor login failed:",
            error
        );

        showLoginError(
            error.message
        );
    }
}


// =====================================================
// STAFF LOGIN
// =====================================================

async function staffLogin() {

    const name =
        getValue("staffName");

    if (!name) {

        showLoginError(
            "Please enter your staff name."
        );

        return;
    }

    try {

        const params =
            queryString({
                name
            });

        const data =
            await apiRequest(
                `/auth/staff/login?${params}`,
                {
                    method: "POST"
                }
            );

        currentUser = {
            ...data,
            name:
                data.name || name,
            role: "staff"
        };

        await loadPatients();

        openStaffDashboard();

    } catch (error) {

        console.error(
            "Staff login failed:",
            error
        );

        showLoginError(
            error.message
        );
    }
}


// =====================================================
// DASHBOARD DISPLAY
// =====================================================

function showDashboard() {

    getElement("loginScreen")
        ?.classList.add("hidden");

    getElement("dashboardScreen")
        ?.classList.remove("hidden");
}

function updateUserHeader(
    role,
    label
) {

    const name =
        currentUser?.name ||
        "User";

    setText(
        "userName",
        name
    );

    setText(
        "userRole",
        label
    );

    setText(
        "userAvatar",
        name
            .charAt(0)
            .toUpperCase()
    );

    [
        "patientNav",
        "doctorNav",
        "staffNav"
    ].forEach(id => {

        getElement(id)
            ?.classList.add(
                "hidden"
            );
    });

    getElement(
        `${role}Nav`
    )?.classList.remove(
        "hidden"
    );
}


// =====================================================
// PATIENT DASHBOARD
// =====================================================

function openPatientDashboard() {

    showDashboard();

    getElement("patientDashboard")
        ?.classList.remove(
            "hidden"
        );

    getElement("doctorDashboard")
        ?.classList.add(
            "hidden"
        );

    getElement("staffDashboard")
        ?.classList.add(
            "hidden"
        );

    updateUserHeader(
        "patient",
        "Patient"
    );

    setText(
        "patientWelcome",
        currentUser.name
    );

    loadPatientData();

    showPatientSection(
        "overview"
    );
}


// =====================================================
// DOCTOR DASHBOARD
// =====================================================

async function openDoctorDashboard() {

    showDashboard();

    getElement("patientDashboard")
        ?.classList.add(
            "hidden"
        );

    getElement("doctorDashboard")
        ?.classList.remove(
            "hidden"
        );

    getElement("staffDashboard")
        ?.classList.add(
            "hidden"
        );

    updateUserHeader(
        "doctor",
        "Doctor"
    );

    setText(
        "doctorWelcome",
        currentUser.name
    );

    /*
     * IMPORTANT:
     * Do not reset the date if the user
     * already selected one.
     */
    const dateInput =
        getElement(
            "doctorScheduleDate"
        );

    if (
        dateInput &&
        !dateInput.value
    ) {
        setToday(
            "doctorScheduleDate"
        );
    }

    /*
     * Load the selected date.
     */
    await loadDoctorSchedule();

    /*
     * Show overview without
     * triggering another API call.
     */
    showDoctorSection(
        "overview",
        false
    );
}


// =====================================================
// STAFF DASHBOARD
// =====================================================

function openStaffDashboard() {

    showDashboard();

    getElement("patientDashboard")
        ?.classList.add(
            "hidden"
        );

    getElement("doctorDashboard")
        ?.classList.add(
            "hidden"
        );

    getElement("staffDashboard")
        ?.classList.remove(
            "hidden"
        );

    updateUserHeader(
        "staff",
        "Clinic Staff"
    );

    setText(
        "staffWelcome",
        currentUser.name
    );

    setToday(
        "staffAppointmentDate"
    );

    loadStaffAppointments();

    showStaffSection(
        "overview"
    );
}


// =====================================================
// PATIENT SECTIONS
// =====================================================

function showPatientSection(
    section
) {

    document.querySelectorAll(
        "#patientDashboard .dashboard-section"
    ).forEach(element => {

        element.classList.add(
            "hidden"
        );
    });

    const sections = {

        overview: [
            "patientOverview",
            "Patient Dashboard"
        ],

        doctors: [
            "patientDoctors",
            "Doctors"
        ],

        book: [
            "patientBook",
            "Book Appointment"
        ],

        appointments: [
            "patientAppointments",
            "My Appointments"
        ]
    };

    const selected =
        sections[section];

    if (!selected) return;

    getElement(selected[0])
        ?.classList.remove(
            "hidden"
        );

    setText(
        "pageTitle",
        selected[1]
    );

    if (
        section === "doctors"
    ) {
        renderDoctorCards();
    }

    if (
        section === "appointments"
    ) {
        loadPatientAppointments();
    }
}


// =====================================================
// PATIENT DATA
// =====================================================

async function loadPatientData() {

    setText(
        "patientDoctorCount",
        doctors.length
    );

    if (!currentUser?.patient_id) {
        return;
    }

    try {

        const params =
            queryString({
                patient_id:
                    currentUser.patient_id
            });

        const appointments =
            await apiRequest(
                `/appointments/my?${params}`
            );

        const list =
            Array.isArray(
                appointments
            )
                ? appointments
                : [];

        setText(
            "patientAppointmentCount",
            list.length
        );

        const upcoming =
            list.filter(
                appointment =>
                    normalizeStatus(
                        appointment.status
                    ) === "booked"
            );

        setText(
            "patientUpcomingCount",
            upcoming.length
        );

        renderUpcomingAppointments(
            upcoming
        );

    } catch (error) {

        console.error(
            "Unable to load patient data:",
            error
        );
    }
}


// =====================================================
// DOCTOR CARDS
// =====================================================

function renderDoctorCards() {

    const container =
        getElement("doctorCards");

    if (!container) return;

    container.innerHTML =
        "";

    if (!doctors.length) {

        container.innerHTML =
            "<p>No doctors available.</p>";

        return;
    }

    doctors.forEach(
        doctor => {

            const card =
                document.createElement(
                    "div"
                );

            card.className =
                "doctor-card";

            const specialities =
                Array.isArray(
                    doctor.specialities
                )
                    ? doctor.specialities
                    : String(
                        doctor.specialities ||
                        ""
                    ).split(";");

            const tags =
                specialities
                    .filter(Boolean)
                    .map(
                        item =>
                            `<span class="speciality-tag">
                                ${escapeHTML(item)}
                            </span>`
                    )
                    .join("");

            card.innerHTML = `
                <div class="doctor-avatar">
                    ${escapeHTML(
                        doctor.name?.charAt(0) ||
                        "D"
                    )}
                </div>

                <h3>
                    ${escapeHTML(
                        doctor.name
                    )}
                </h3>

                <p>
                    Specialist
                </p>

                <div>
                    ${tags}
                </div>

                <br>

                <button
                    class="secondary-btn"
                    type="button">
                    Book with doctor
                </button>
            `;

            card.querySelector(
                "button"
            ).addEventListener(
                "click",
                () => {

                    selectDoctorForBooking(
                        doctor.doctor_id
                    );
                }
            );

            container.appendChild(
                card
            );
        }
    );
}

function selectDoctorForBooking(
    doctorId
) {

    const select =
        getElement(
            "bookingDoctor"
        );

    if (select) {
        select.value =
            doctorId;
    }

    showPatientSection(
        "book"
    );
}


// =====================================================
// AVAILABLE SLOTS
// =====================================================

async function loadAvailableSlots() {

    const doctorId =
        getValue(
            "bookingDoctor"
        );

    const date =
        getValue(
            "bookingDate"
        );

    const visitType =
        getValue(
            "visitType"
        );

    if (
        !doctorId ||
        !date ||
        !visitType
    ) {

        showToast(
            "Please select doctor, date and visit type.",
            true
        );

        return;
    }

    try {

        const params =
            queryString({
                doctor_id:
                    doctorId,

                date,

                visit_type:
                    normalizeVisitType(
                        visitType
                    ),

                patient_id:
                    currentUser?.patient_id
            });

        const result =
            await apiRequest(
                `/appointments/slots?${params}`
            );

        const slots =
            Array.isArray(result)
                ? result
                : result.available_slots ||
                    [];

        renderSlots(
            slots,
            "availableSlotsContainer",
            bookAppointment
        );

    } catch (error) {

        console.error(
            "Unable to load available slots:",
            error
        );
    }
}


// =====================================================
// RENDER SLOTS
// =====================================================

function renderSlots(
    slots,
    containerId,
    callback
) {

    const container =
        getElement(containerId);

    if (!container) return;

    container.innerHTML =
        "";

    if (
        !Array.isArray(slots) ||
        slots.length === 0
    ) {

        container.innerHTML = `
            <div class="content-card">
                <p>
                    No available slots for this selection.
                </p>
            </div>
        `;

        return;
    }

    const wrapper =
        document.createElement(
            "div"
        );

    wrapper.innerHTML = `
        <div class="content-card">

            <div class="section-header">

                <div>

                    <span class="eyebrow">
                        Available Times
                    </span>

                    <h3>
                        Select a slot
                    </h3>

                </div>

            </div>

            <div class="slots-grid"></div>

        </div>
    `;

    const grid =
        wrapper.querySelector(
            ".slots-grid"
        );

    slots.forEach(
        slot => {

            const startTime =
                typeof slot === "string"
                    ? slot
                    : slot.start_time;

            if (!startTime) return;

            const button =
                document.createElement(
                    "button"
                );

            button.type =
                "button";

            button.className =
                "slot-btn";

            button.textContent =
                startTime;

            button.addEventListener(
                "click",
                () => {

                    callback(
                        startTime
                    );
                }
            );

            grid.appendChild(
                button
            );
        }
    );

    container.appendChild(
        wrapper
    );
}


// =====================================================
// BOOK APPOINTMENT - PATIENT
// =====================================================

async function bookAppointment(
    startTime
) {

    const doctorId =
        getValue(
            "bookingDoctor"
        );

    const date =
        getValue(
            "bookingDate"
        );

    const visitType =
        normalizeVisitType(
            getValue(
                "visitType"
            )
        );

    if (
        !currentUser?.patient_id
    ) {

        showToast(
            "Please log in as a patient first.",
            true
        );

        return;
    }

    try {

        const params =
            queryString({

                patient_id:
                    currentUser.patient_id,

                doctor_id:
                    doctorId,

                speciality:
                    getSpeciality(
                        doctorId
                    ),

                appointment_date:
                    date,

                start_time:
                    startTime,

                visit_type:
                    visitType
            });

        await apiRequest(
            `/appointments/?${params}`,
            {
                method: "POST"
            }
        );

        showToast(
            "Appointment booked successfully."
        );

        await loadPatientData();

        await loadAvailableSlots();

    } catch (error) {

        console.error(
            "Booking failed:",
            error
        );
    }
}


// =====================================================
// PATIENT APPOINTMENTS
// =====================================================

async function loadPatientAppointments() {

    if (
        !currentUser?.patient_id
    ) {
        return;
    }

    try {

        const params =
            queryString({
                patient_id:
                    currentUser.patient_id
            });

        const appointments =
            await apiRequest(
                `/appointments/my?${params}`
            );

        renderPatientAppointments(
            Array.isArray(
                appointments
            )
                ? appointments
                : []
        );

    } catch (error) {

        console.error(
            "Unable to load patient appointments:",
            error
        );
    }
}

function renderPatientAppointments(
    appointments
) {

    const container =
        getElement(
            "patientAppointmentsTable"
        );

    if (!container) return;

    if (!appointments.length) {

        container.innerHTML =
            "<p>No appointments found.</p>";

        return;
    }

    let html = `
        <table>

            <thead>

                <tr>
                    <th>Date</th>
                    <th>Time</th>
                    <th>Doctor</th>
                    <th>Visit Type</th>
                    <th>Status</th>
                    <th>Action</th>
                </tr>

            </thead>

            <tbody>
    `;

    appointments.forEach(
        appointment => {

            const id =
                appointment.id;

            html += `
                <tr>

                    <td>
                        ${escapeHTML(
                            appointment.appointment_date
                        )}
                    </td>

                    <td>
                        ${escapeHTML(
                            appointment.start_time
                        )}
                    </td>

                    <td>
                        ${escapeHTML(
                            appointment.doctor_name ||
                            getDoctorName(
                                appointment.doctor_id
                            )
                        )}
                    </td>

                    <td>
                        ${formatVisitType(
                            appointment.visit_type
                        )}
                    </td>

                    <td>
                        ${statusBadge(
                            appointment.status
                        )}
                    </td>

                    <td>

                        ${
                            normalizeStatus(
                                appointment.status
                            ) === "booked"

                                ? `
                                    <button
                                        class="action-btn danger"
                                        onclick="cancelPatientAppointment(${Number(id)})">
                                        Cancel
                                    </button>
                                  `

                                : ""
                        }

                    </td>

                </tr>
            `;
        }
    );

    html += `
            </tbody>
        </table>
    `;

    container.innerHTML =
        html;
}


// =====================================================
// PATIENT CANCEL
// =====================================================

async function cancelPatientAppointment(
    appointmentId
) {

    if (
        !confirm(
            "Are you sure you want to cancel this appointment?"
        )
    ) {
        return;
    }

    try {

        await apiRequest(
            `/appointments/${encodeURIComponent(
                appointmentId
            )}/cancel`,
            {
                method: "PATCH"
            }
        );

        showToast(
            "Appointment cancelled successfully."
        );

        await loadPatientAppointments();

        await loadPatientData();

    } catch (error) {

        console.error(
            "Cancellation failed:",
            error
        );
    }
}


// =====================================================
// UPCOMING APPOINTMENTS
// =====================================================

function renderUpcomingAppointments(
    appointments
) {

    const container =
        getElement(
            "patientUpcomingAppointments"
        );

    if (!container) return;

    if (!appointments.length) {

        container.innerHTML = `
            <p style="
                color:#71858c;
                font-size:13px;
            ">
                No upcoming appointments.
            </p>
        `;

        return;
    }

    container.innerHTML =
        appointments
            .slice(0, 3)
            .map(
                appointment => `
                    <div style="
                        display:flex;
                        justify-content:space-between;
                        padding:14px 0;
                        border-bottom:1px solid #e1eaed;
                    ">

                        <div>

                            <strong>
                                ${escapeHTML(
                                    appointment.doctor_name ||
                                    getDoctorName(
                                        appointment.doctor_id
                                    )
                                )}
                            </strong>

                            <div style="
                                color:#71858c;
                                font-size:11px;
                                margin-top:4px;
                            ">

                                ${escapeHTML(
                                    appointment.appointment_date
                                )}

                                ·

                                ${escapeHTML(
                                    appointment.start_time
                                )}

                            </div>

                        </div>

                        <div>
                            ${statusBadge(
                                appointment.status
                            )}
                        </div>

                    </div>
                `
            )
            .join("");
}


// =====================================================
// DOCTOR SECTIONS
// =====================================================

function showDoctorSection(
    section,
    refresh = true
) {

    document.querySelectorAll(
        "#doctorDashboard .dashboard-section"
    ).forEach(element => {

        element.classList.add(
            "hidden"
        );
    });

    const sections = {

        overview: [
            "doctorOverview",
            "Doctor Dashboard"
        ],

        schedule: [
            "doctorSchedule",
            "My Schedule"
        ],

        patients: [
            "doctorPatients",
            "Today's Patients"
        ]
    };

    const selected =
        sections[section];

    if (!selected) return;

    getElement(selected[0])
        ?.classList.remove(
            "hidden"
        );

    setText(
        "pageTitle",
        selected[1]
    );

    /*
     * Refresh only when explicitly
     * requested.
     */
    if (refresh) {
        loadDoctorSchedule();
    }
}


// =====================================================
// DOCTOR SCHEDULE
// =====================================================

async function loadDoctorSchedule() {

    console.log(
        "================================="
    );

    console.log(
        "LOAD DOCTOR SCHEDULE"
    );

    console.log(
        "================================="
    );

    if (
        !currentUser?.doctor_id
    ) {

        console.warn(
            "Doctor not logged in."
        );

        return;
    }

    const dateInput =
        getElement(
            "doctorScheduleDate"
        );

    if (!dateInput) {

        console.error(
            "ERROR: doctorScheduleDate element not found."
        );

        return;
    }

    const selectedDate =
        dateInput.value;

    console.log(
        "Doctor ID:",
        currentUser.doctor_id
    );

    console.log(
        "Selected date:",
        selectedDate
    );

    if (!selectedDate) {

        console.warn(
            "No schedule date selected."
        );

        return;
    }

    try {

        const params =
            queryString({
                doctor_id:
                    currentUser.doctor_id
            });

        const url =
            `/appointments/doctor?${params}`;

        console.log(
            "Calling API:",
            url
        );

        const appointments =
            await apiRequest(
                url
            );

        console.log(
            "API appointments:",
            appointments
        );

        const list =
            Array.isArray(
                appointments
            )
                ? appointments
                : [];

        console.log(
            "Total appointments:",
            list.length
        );

        /*
         * Normalize selected date.
         *
         * Example:
         * 2026-12-04
         */
        const normalizedSelectedDate =
            String(
                selectedDate
            ).substring(
                0,
                10
            );

        /*
         * Filter appointments
         * for selected date.
         */
        const filteredAppointments =
            list.filter(
                appointment => {

                    const appointmentDate =
                        String(
                            appointment.appointment_date ||
                            appointment.date ||
                            ""
                        ).substring(
                            0,
                            10
                        );

                    console.log(
                        "Checking appointment:",
                        appointment.id,
                        appointmentDate,
                        "against",
                        normalizedSelectedDate
                    );

                    return (
                        appointmentDate ===
                        normalizedSelectedDate
                    );
                }
            );

        console.log(
            "Filtered appointments:",
            filteredAppointments
        );

        console.log(
            "Filtered count:",
            filteredAppointments.length
        );

        /*
         * Render exactly the appointments
         * belonging to selected date.
         */
        renderDoctorSchedule(
            filteredAppointments
        );

        updateDoctorStats(
            filteredAppointments
        );

    } catch (error) {

        console.error(
            "Unable to load doctor schedule:",
            error
        );

        const container =
            getElement(
                "doctorScheduleTable"
            );

        if (container) {

            container.innerHTML = `
                <div class="error-message">

                    <strong>
                        Unable to load appointments
                    </strong>

                    <br><br>

                    <small>
                        ${escapeHTML(
                            error.message ||
                            ""
                        )}
                    </small>

                </div>
            `;
        }
    }
}


// =====================================================
// DOCTOR SCHEDULE TABLE
// =====================================================

function renderDoctorSchedule(
    appointments
) {

    const container =
        getElement(
            "doctorScheduleTable"
        );

    if (!container) {

        console.error(
            "ERROR: doctorScheduleTable element not found."
        );

        return;
    }

    console.log(
        "Rendering doctor appointments:",
        appointments
    );

    if (
        !appointments ||
        appointments.length === 0
    ) {

        container.innerHTML = `
            <div class="empty-state">

                <div class="empty-icon">
                    📅
                </div>

                <h3>
                    No appointments
                </h3>

                <p>
                    No appointments are scheduled
                    for this date.
                </p>

            </div>
        `;

        return;
    }

    /*
     * Do not mutate the original array.
     */
    const sortedAppointments =
        [...appointments].sort(
            (a, b) =>
                String(
                    a.start_time || ""
                ).localeCompare(
                    String(
                        b.start_time || ""
                    )
                )
        );

    let html = `
        <div class="table-wrapper">

            <table>

                <thead>

                    <tr>

                        <th>
                            Time
                        </th>

                        <th>
                            Patient
                        </th>

                        <th>
                            Visit Type
                        </th>

                        <th>
                            Status
                        </th>

                        <th>
                            Action
                        </th>

                    </tr>

                </thead>

                <tbody>
    `;

    sortedAppointments.forEach(
        appointment => {

            /*
             * Your backend already returns
             * patient_name and patient_mobile.
             *
             * Use those first.
             */
            const patientName =
                appointment.patient_name ||
                getPatientName(
                    appointment.patient_id
                ) ||
                appointment.patient_id ||
                "-";

            const patientMobile =
                appointment.patient_mobile ||
                getPatientMobile(
                    appointment.patient_id
                ) ||
                "";

            const status =
                normalizeStatus(
                    appointment.status
                );

            html += `
                <tr>

                    <td>

                        <strong>
                            ${escapeHTML(
                                appointment.start_time ||
                                "-"
                            )}
                        </strong>

                        ${
                            appointment.end_time
                                ? `
                                    <br>

                                    <small>
                                        Until
                                        ${escapeHTML(
                                            appointment.end_time
                                        )}
                                    </small>
                                  `
                                : ""
                        }

                    </td>

                    <td>

                        <strong>
                            ${escapeHTML(
                                patientName
                            )}
                        </strong>

                        <br>

                        <small>
                            ID:
                            ${escapeHTML(
                                appointment.patient_id ||
                                "-"
                            )}
                        </small>

                        ${
                            patientMobile
                                ? `
                                    <br>

                                    <small>
                                        ${escapeHTML(
                                            patientMobile
                                        )}
                                    </small>
                                  `
                                : ""
                        }

                    </td>

                    <td>

                        ${escapeHTML(
                            formatVisitType(
                                appointment.visit_type
                            )
                        )}

                    </td>

                    <td>

                        ${statusBadge(
                            appointment.status
                        )}

                    </td>

                    <td>

                        ${
                            status === "booked"

                                ? `
                                    <button
                                        class="action-btn"
                                        type="button"
                                        onclick="completeAppointment(${Number(
                                            appointment.id
                                        )})">

                                        Mark Completed

                                    </button>
                                  `

                                : status === "completed"

                                    ? `
                                        <span
                                            class="completed-label">

                                            Completed

                                        </span>
                                      `

                                    : "-"
                        }

                    </td>

                </tr>
            `;
        }
    );

    html += `
                </tbody>

            </table>

        </div>
    `;

    container.innerHTML =
        html;
}


// =====================================================
// COMPLETE APPOINTMENT
// =====================================================

async function completeAppointment(
    appointmentId
) {

    if (
        !confirm(
            "Mark this visit as completed?"
        )
    ) {
        return;
    }

    try {

        await apiRequest(
            `/appointments/${encodeURIComponent(
                appointmentId
            )}/complete`,
            {
                method: "PATCH"
            }
        );

        showToast(
            "Visit marked as completed."
        );

        await loadDoctorSchedule();

    } catch (error) {

        console.error(
            "Unable to complete appointment:",
            error
        );
    }
}


// =====================================================
// DOCTOR STATS
// =====================================================

function updateDoctorStats(
    appointments
) {

    const completed =
        appointments.filter(
            appointment =>
                normalizeStatus(
                    appointment.status
                ) === "completed"
        ).length;

    const pending =
        appointments.filter(
            appointment =>
                normalizeStatus(
                    appointment.status
                ) === "booked"
        ).length;

    setText(
        "doctorTodayCount",
        appointments.length
    );

    setText(
        "doctorCompletedCount",
        completed
    );

    setText(
        "doctorPendingCount",
        pending
    );
}


// =====================================================
// STAFF SECTIONS
// =====================================================

function showStaffSection(
    section
) {

    document.querySelectorAll(
        "#staffDashboard .dashboard-section"
    ).forEach(element => {

        element.classList.add(
            "hidden"
        );
    });

    const sections = {

        overview: [
            "staffOverview",
            "Staff Dashboard"
        ],

        appointments: [
            "staffAppointments",
            "All Appointments"
        ],

        book: [
            "staffBook",
            "Book Appointment"
        ]
    };

    const selected =
        sections[section];

    if (!selected) return;

    getElement(selected[0])
        ?.classList.remove(
            "hidden"
        );

    setText(
        "pageTitle",
        selected[1]
    );

    if (
        section === "appointments"
    ) {
        loadStaffAppointments();
    }
}


// =====================================================
// STAFF APPOINTMENTS
// =====================================================

async function loadStaffAppointments() {

    const date =
        getValue("staffAppointmentDate");

    const doctorId =
        getValue("staffDoctorFilter");

    const search =
        getValue("staffAppointmentSearch").toLowerCase();

    try {

        const appointments =
            await apiRequest("/appointments/");

        let list =
            Array.isArray(appointments)
                ? appointments
                : [];

        // Date filter
        if (date) {

            list = list.filter(
                appointment =>
                    String(
                        appointment.appointment_date ||
                        appointment.date ||
                        ""
                    ).substring(0, 10) === date
            );
        }

        // Doctor filter
        if (doctorId) {

            list = list.filter(
                appointment =>
                    String(
                        appointment.doctor_id || ""
                    ) === String(doctorId)
            );
        }

        // Search by:
        // Appointment ID
        // Patient ID
        // Patient name
        // Mobile
        // Doctor name
        if (search) {

            list = list.filter(appointment => {

                const appointmentId =
                    String(
                        appointment.appointment_id ||
                        appointment.id ||
                        ""
                    ).toLowerCase();

                const patientId =
                    String(
                        appointment.patient_id ||
                        ""
                    ).toLowerCase();

                const patientName =
                    String(
                        appointment.patient_name ||
                        getPatientName(
                            appointment.patient_id
                        ) ||
                        ""
                    ).toLowerCase();

                const patientMobile =
                    String(
                        appointment.patient_mobile ||
                        getPatientMobile(
                            appointment.patient_id
                        ) ||
                        ""
                    ).toLowerCase();

                const doctorName =
                    String(
                        appointment.doctor_name ||
                        getDoctorName(
                            appointment.doctor_id
                        ) ||
                        ""
                    ).toLowerCase();

                return (
                    appointmentId.includes(search) ||
                    patientId.includes(search) ||
                    patientName.includes(search) ||
                    patientMobile.includes(search) ||
                    doctorName.includes(search)
                );
            });
        }

        allAppointments = list;

        renderStaffAppointments(list);

        setText(
            "staffTodayCount",
            list.length
        );

    } catch (error) {

        console.error(
            "Unable to load staff appointments:",
            error
        );
    }
}

function clearStaffAppointmentSearch() {

    const searchInput =
        getElement("staffAppointmentSearch");

    const dateInput =
        getElement("staffAppointmentDate");

    const doctorInput =
        getElement("staffDoctorFilter");

    if (searchInput) {
        searchInput.value = "";
    }

    if (dateInput) {
        dateInput.value = "";
    }

    if (doctorInput) {
        doctorInput.value = "";
    }

    loadStaffAppointments();
}

// =====================================================
// STAFF APPOINTMENTS TABLE
// =====================================================

function renderStaffAppointments(
    appointments
) {

    const container =
        getElement(
            "staffAppointmentsTable"
        );

    if (!container) return;

    if (!appointments.length) {

        container.innerHTML =
            "<p>No appointments found.</p>";

        return;
    }

    let html = `
        <table>

            <thead>

                <tr>

                    <th>
                        Time
                    </th>

                    <th>
                        Patient
                    </th>

                    <th>
                        Doctor
                    </th>

                    <th>
                        Visit Type
                    </th>

                    <th>
                        Status
                    </th>

                    <th>
                        Action
                    </th>

                </tr>

            </thead>

            <tbody>
    `;

    appointments.forEach(
        appointment => {

            html += `
                <tr>

                    <td>
                        ${escapeHTML(
                            appointment.start_time
                        )}
                    </td>

                    <td>
                        ${escapeHTML(
                            appointment.patient_name ||
                            getPatientName(
                                appointment.patient_id
                            )
                        )}
                    </td>

                    <td>
                        ${escapeHTML(
                            appointment.doctor_name ||
                            getDoctorName(
                                appointment.doctor_id
                            )
                        )}
                    </td>

                    <td>
                        ${formatVisitType(
                            appointment.visit_type
                        )}
                    </td>

                    <td>
                        ${statusBadge(
                            appointment.status
                        )}
                    </td>

                    <td>

                        ${
                            normalizeStatus(
                                appointment.status
                            ) === "booked"

                                ? `
                                    <button
                                        class="action-btn danger"
                                        onclick="staffCancelAppointment(${Number(
                                            appointment.id
                                        )})">

                                        Cancel

                                    </button>
                                  `

                                : ""
                        }

                    </td>

                </tr>
            `;
        }
    );

    html += `
            </tbody>
        </table>
    `;

    container.innerHTML =
        html;
}


// =====================================================
// STAFF CANCEL
// =====================================================

async function staffCancelAppointment(
    appointmentId
) {

    if (
        !confirm(
            "Cancel this appointment?"
        )
    ) {
        return;
    }

    try {

        await apiRequest(
            `/appointments/${encodeURIComponent(
                appointmentId
            )}/cancel`,
            {
                method: "PATCH"
            }
        );

        showToast(
            "Appointment cancelled successfully."
        );

        await loadStaffAppointments();

    } catch (error) {

        console.error(
            "Staff cancellation failed:",
            error
        );
    }
}


// =====================================================
// STAFF FIND SLOTS
// =====================================================

async function staffFindSlots() {

    const doctorId =
        getValue(
            "staffBookingDoctor"
        );

    const date =
        getValue(
            "staffBookingDate"
        );

    const visitType =
        getValue(
            "staffVisitType"
        );

    if (
        !doctorId ||
        !date ||
        !visitType
    ) {

        showToast(
            "Please select doctor, date and visit type.",
            true
        );

        return;
    }

    try {

        const params =
            queryString({

                doctor_id:
                    doctorId,

                date,

                visit_type:
                    normalizeVisitType(
                        visitType
                    )
            });

        const result =
            await apiRequest(
                `/appointments/slots?${params}`
            );

        const slots =
            Array.isArray(result)
                ? result
                : result.available_slots ||
                    [];

        renderSlots(
            slots,
            "staffAvailableSlots",
            staffBookAppointment
        );

    } catch (error) {

        console.error(
            "Unable to load staff booking slots:",
            error
        );
    }
}


// =====================================================
// STAFF BOOK APPOINTMENT
// =====================================================

async function staffBookAppointment(
    startTime
) {

    const patientName =
        getValue(
            "staffPatientName"
        );

    const patientMobile =
        getValue(
            "staffPatientMobile"
        );

    const doctorId =
        getValue(
            "staffBookingDoctor"
        );

    const date =
        getValue(
            "staffBookingDate"
        );

    const visitType =
        normalizeVisitType(
            getValue(
                "staffVisitType"
            )
        );

    if (
        !patientName ||
        !patientMobile
    ) {

        showToast(
            "Patient name and mobile are required.",
            true
        );

        return;
    }

    if (
        !/^[0-9]{10}$/.test(
            patientMobile
        )
    ) {

        showToast(
            "Please enter a valid 10-digit mobile number.",
            true
        );

        return;
    }

    try {

        const patientParams =
            queryString({

                name:
                    patientName,

                mobile:
                    patientMobile
            });

        const patient =
            await apiRequest(
                `/auth/patient/login?${patientParams}`,
                {
                    method: "POST"
                }
            );

        if (!patient.patient_id) {

            throw new Error(
                "Patient login did not return a patient ID."
            );
        }

        const bookingParams =
            queryString({

                patient_id:
                    patient.patient_id,

                doctor_id:
                    doctorId,

                speciality:
                    getSpeciality(
                        doctorId
                    ),

                appointment_date:
                    date,

                start_time:
                    startTime,

                visit_type:
                    visitType
            });

        await apiRequest(
            `/appointments/?${bookingParams}`,
            {
                method: "POST"
            }
        );

        showToast(
            "Appointment booked successfully."
        );

        await loadPatients();

        await staffFindSlots();

        await loadStaffAppointments();

    } catch (error) {

        console.error(
            "Staff booking failed:",
            error
        );
    }
}


// =====================================================
// STATUS BADGE
// =====================================================

function statusBadge(
    status
) {

    const value =
        normalizeStatus(status);

    const labels = {

        booked:
            "Booked",

        completed:
            "Completed",

        cancelled:
            "Cancelled"
    };

    const classNames = {

        booked:
            "status-booked",

        completed:
            "status-completed",

        cancelled:
            "status-cancelled"
    };

    return `
        <span class="status ${
            classNames[value] ||
            "status-booked"
        }">

            ${
                labels[value] ||
                escapeHTML(status)
            }

        </span>
    `;
}


// =====================================================
// LOGIN ERROR
// =====================================================

function showLoginError(
    message
) {

    const error =
        getElement(
            "loginError"
        );

    if (!error) {

        showToast(
            message,
            true
        );

        return;
    }

    error.textContent =
        message;

    error.style.display =
        "block";
}


// =====================================================
// TOAST
// =====================================================

let toastTimeout = null;

function showToast(
    message,
    isError = false
) {

    const toast =
        getElement("toast");

    if (!toast) {

        console.log(
            message
        );

        return;
    }

    toast.textContent =
        message;

    toast.style.background =
        isError
            ? "#c74646"
            : "#17313a";

    toast.classList.add(
        "show"
    );

    clearTimeout(
        toastTimeout
    );

    toastTimeout =
        setTimeout(
            () => {

                toast.classList.remove(
                    "show"
                );

            },
            3000
        );
}


// =====================================================
// LOGOUT
// =====================================================

function logout() {

    currentUser =
        null;

    getElement(
        "dashboardScreen"
    )?.classList.add(
        "hidden"
    );

    getElement(
        "loginScreen"
    )?.classList.remove(
        "hidden"
    );

    [
        "patientName",
        "patientMobile",
        "staffName"
    ].forEach(id => {

        const input =
            getElement(id);

        if (input) {
            input.value = "";
        }
    });

    selectRole(
        "patient"
    );
}