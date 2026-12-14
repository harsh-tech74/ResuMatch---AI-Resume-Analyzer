
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FiPower, FiTrash2 } from "react-icons/fi";
import "./dashboard.css";

type ATSResult = {
    atsScore: number;
    breakdown: {
        skills: { matched: number; total: number };
        keywords: { matched: number; total: number };
    };
    matchedSkills: string[];
    missingSkills: string[];
    matchedKeywords: string[];
    missingKeywords: string[];
};

type User = {
    name: string;
    email: string;
};

type Resume = {
    _id: string;
    fileName: string;
    fileType: string;
    filePath: string;
    extractedText: string;
    createdAt: string;
    updatedAt: string;
};

type Section = "dashboard" | "resumes" | "history" | "analysis" | "profile";

type ResumeAnalysis = {
    overallScore: number;
    summary: string;
    detectedSections: string[];
    strengths: string[];
    weaknesses: string[];
    missingSections: string[];
    skillsFound: string[];
    suggestions: string[];
};

type AnalysisHistoryItem = {
    _id: string;
    resumeId: {
        _id: string;
        fileName: string;
        fileType: string;
    } | null;
    jobDescription: string;
    overallScore: number;
    atsScore: number;
    analysis: ResumeAnalysis;
    atsDetails: ATSResult;
    createdAt: string;
};

type ApiResponse = {
    message?: string;
    user?: User;
    resumes?: Resume[];
    analysis?: ResumeAnalysis;
    atsResult?: ATSResult;
    history?: AnalysisHistoryItem[];
};

const API_URL = "http://localhost:5000/api";

async function readJson(response: Response): Promise<ApiResponse> {
    try {
        return (await response.json()) as ApiResponse;
    } catch {
        return {};
    }
}

function Dashboard() {
    const navigate = useNavigate();

    const [user, setUser] = useState<User | null>(null);
    const [loading, setLoading] = useState(true);
    const [activeSection, setActiveSection] = useState<Section>("dashboard");

    const [showProfileMenu, setShowProfileMenu] = useState(false);
    const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

    const [resumeToDelete, setResumeToDelete] = useState<string | null>(null);
    const [deleteError, setDeleteError] = useState("");
    const [deletingResumeId, setDeletingResumeId] = useState<string | null>(null);
    const [openMenuId, setOpenMenuId] = useState<string | null>(null);

    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [uploading, setUploading] = useState(false);
    const [uploadMessage, setUploadMessage] = useState("");

    const [resumes, setResumes] = useState<Resume[]>([]);

    const [analyzingResumeId, setAnalyzingResumeId] = useState<string | null>(null);
    const [analysisError, setAnalysisError] = useState("");
    const [selectedAnalysis, setSelectedAnalysis] = useState<ResumeAnalysis | null>(null);
    const [selectedATSResult, setSelectedATSResult] = useState<ATSResult | null>(null);
    const [analysisResumeName, setAnalysisResumeName] = useState("");

    const [latestScore, setLatestScore] = useState<number | null>(null);
    const [analysisCount, setAnalysisCount] = useState(0);

    const [jobDescription, setJobDescription] = useState("");
    const [selectedResumeForAnalysis, setSelectedResumeForAnalysis] =
        useState<Resume | null>(null);

    const [analysisHistory, setAnalysisHistory] = useState<AnalysisHistoryItem[]>([]);
    const [historyLoading, setHistoryLoading] = useState(false);
    const [historyError, setHistoryError] = useState("");
    const [historyRefresh, setHistoryRefresh] = useState(0);

    const fileInputRef = useRef<HTMLInputElement>(null);

    const forceLogin = () => {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        navigate("/login", { replace: true });
    };

    useEffect(() => {
        let cancelled = false;

        const loadDashboard = async () => {
            const token = localStorage.getItem("token");

            if (!token) {
                navigate("/login", { replace: true });
                return;
            }

            try {
                const headers = {
                    Authorization: `Bearer ${token}`,
                };

                const [profileResponse, resumesResponse] = await Promise.all([
                    fetch(`${API_URL}/user/profile`, { headers }),
                    fetch(`${API_URL}/resume`, { headers }),
                ]);

                const profileData = await readJson(profileResponse);

                if (cancelled) return;

                if (!profileResponse.ok) {
                    forceLogin();
                    return;
                }

                setUser(profileData.user ?? null);

                const resumesData = await readJson(resumesResponse);

                if (cancelled) return;

                if (resumesResponse.ok) {
                    setResumes(
                        Array.isArray(resumesData.resumes)
                            ? resumesData.resumes
                            : []
                    );
                } else {
                    console.error(
                        "Failed to fetch resumes:",
                        resumesData.message || resumesResponse.status
                    );
                }
            } catch (error) {
                if (!cancelled) {
                    console.error("Dashboard loading error:", error);
                }
            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        };

        void loadDashboard();

        return () => {
            cancelled = true;
        };
    }, [navigate]);

    useEffect(() => {
        if (activeSection !== "history") return;

        let cancelled = false;

        const fetchAnalysisHistory = async () => {
            const token = localStorage.getItem("token");

            if (!token) {
                forceLogin();
                return;
            }

            try {
                setHistoryLoading(true);
                setHistoryError("");

                const response = await fetch(`${API_URL}/resume/history`, {
                    method: "GET",
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                });

                const data = await readJson(response);

                if (response.status === 401 || response.status === 403) {
                    forceLogin();
                    return;
                }

                if (!response.ok) {
                    throw new Error(
                        data.message || "Failed to fetch analysis history."
                    );
                }

                if (!cancelled) {
                    setAnalysisHistory(
                        Array.isArray(data.history) ? data.history : []
                    );
                }
            } catch (error) {
                if (!cancelled) {
                    setHistoryError(
                        error instanceof Error
                            ? error.message
                            : "Unable to load analysis history."
                    );
                }
            } finally {
                if (!cancelled) {
                    setHistoryLoading(false);
                }
            }
        };

        void fetchAnalysisHistory();

        return () => {
            cancelled = true;
        };
    }, [activeSection, historyRefresh, navigate]);

    const validateFile = (file: File): string | null => {
        const allowedExtensions = [".pdf", ".docx", ".jpg", ".jpeg", ".png"];
        const fileName = file.name.toLowerCase();

        const isAllowed = allowedExtensions.some((extension) =>
            fileName.endsWith(extension)
        );

        if (!isAllowed) {
            return "Only PDF, DOCX, JPG, JPEG, and PNG files are allowed.";
        }

        if (file.size === 0) {
            return "The selected file is empty.";
        }

        if (file.size > 5 * 1024 * 1024) {
            return "File size must not exceed 5 MB.";
        }

        return null;
    };

    const handleLogout = () => {
        forceLogin();
    };

    const handleViewResume = async (resumeId: string) => {
        const token = localStorage.getItem("token");

        if (!token) {
            forceLogin();
            return;
        }

        try {
            const response = await fetch(
                `${API_URL}/resume/${encodeURIComponent(resumeId)}/view`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            if (response.status === 401 || response.status === 403) {
                forceLogin();
                return;
            }

            if (!response.ok) {
                throw new Error("Unable to open this resume.");
            }

            const blob = await response.blob();
            const fileUrl = URL.createObjectURL(blob);
            const newTab = window.open(fileUrl, "_blank");

            if (!newTab) {
                URL.revokeObjectURL(fileUrl);
                throw new Error("Popup blocked. Please allow popups and try again.");
            }

            newTab.opener = null;

            window.setTimeout(() => {
                URL.revokeObjectURL(fileUrl);
            }, 60000);
        } catch (error) {
            console.error("View resume error:", error);

            window.alert(
                error instanceof Error
                    ? error.message
                    : "Something went wrong while opening the resume."
            );
        }
    };

    const handleDeleteResume = async (resumeId: string) => {
        if (deletingResumeId !== null) return;

        const token = localStorage.getItem("token");

        if (!token) {
            forceLogin();
            return;
        }

        try {
            setDeletingResumeId(resumeId);
            setDeleteError("");

            const response = await fetch(
                `${API_URL}/resume/${encodeURIComponent(resumeId)}`,
                {
                    method: "DELETE",
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            const data = await readJson(response);

            if (response.status === 401 || response.status === 403) {
                forceLogin();
                return;
            }

            if (!response.ok) {
                throw new Error(
                    data.message ||
                    `Failed to delete resume. Status: ${response.status}`
                );
            }

            setResumes((currentResumes) =>
                currentResumes.filter((resume) => resume._id !== resumeId)
            );

            if (selectedResumeForAnalysis?._id === resumeId) {
                setSelectedResumeForAnalysis(null);
                setSelectedAnalysis(null);
                setSelectedATSResult(null);
                setAnalysisResumeName("");
                setAnalysisError("");
                setJobDescription("");
                setLatestScore(null);

                if (activeSection === "analysis") {
                    setActiveSection("resumes");
                }
            }

            setUploadMessage("");
            setResumeToDelete(null);
            setDeleteError("");
        } catch (error) {
            console.error("Delete resume error:", error);

            setDeleteError(
                error instanceof Error
                    ? error.message
                    : "Something went wrong while deleting the resume."
            );
        } finally {
            setDeletingResumeId(null);
        }
    };

    const handleUpload = async () => {
        if (uploading) return;

        if (!selectedFile) {
            setUploadMessage("Please select a resume first.");
            return;
        }

        const validationError = validateFile(selectedFile);

        if (validationError) {
            setUploadMessage(validationError);
            return;
        }

        const token = localStorage.getItem("token");

        if (!token) {
            forceLogin();
            return;
        }

        try {
            setUploading(true);
            setUploadMessage("");

            const formData = new FormData();
            formData.append("resume", selectedFile);

            const uploadResponse = await fetch(`${API_URL}/resume/upload`, {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${token}`,
                },
                body: formData,
            });

            const uploadData = await readJson(uploadResponse);

            if (uploadResponse.status === 401 || uploadResponse.status === 403) {
                forceLogin();
                return;
            }

            if (!uploadResponse.ok) {
                throw new Error(
                    uploadData.message ||
                    `Resume upload failed. Status: ${uploadResponse.status}`
                );
            }

            setSelectedFile(null);

            if (fileInputRef.current) {
                fileInputRef.current.value = "";
            }

            const listResponse = await fetch(`${API_URL}/resume`, {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });

            const listData = await readJson(listResponse);

            if (!listResponse.ok) {
                throw new Error(
                    listData.message ||
                    "Resume uploaded, but the resume list could not be refreshed."
                );
            }

            setResumes(Array.isArray(listData.resumes) ? listData.resumes : []);
            setUploadMessage("Resume uploaded successfully!");
        } catch (error) {
            console.error("Resume upload error:", error);

            setUploadMessage(
                error instanceof Error
                    ? error.message
                    : "Something went wrong. Please check your connection and try again."
            );
        } finally {
            setUploading(false);
        }
    };

    const handleAnalyzeResume = (resume: Resume) => {
        const token = localStorage.getItem("token");

        if (!token) {
            forceLogin();
            return;
        }

        setAnalysisError("");
        setSelectedAnalysis(null);
        setSelectedATSResult(null);
        setJobDescription("");
        setSelectedResumeForAnalysis(resume);
        setAnalysisResumeName(resume.fileName);
        setAnalyzingResumeId(null);
        setActiveSection("analysis");
    };

    const runResumeAnalysis = async () => {
        if (analyzingResumeId !== null) return;

        if (!selectedResumeForAnalysis) {
            setAnalysisError("Please select a resume first.");
            return;
        }

        if (!jobDescription.trim()) {
            setAnalysisError("Please paste the job description first.");
            return;
        }

        const token = localStorage.getItem("token");

        if (!token) {
            forceLogin();
            return;
        }

        try {
            setAnalyzingResumeId(selectedResumeForAnalysis._id);
            setAnalysisError("");
            setSelectedAnalysis(null);
            setSelectedATSResult(null);

            const response = await fetch(
                `${API_URL}/resume/${encodeURIComponent(
                    selectedResumeForAnalysis._id
                )}/analyze`,
                {
                    method: "POST",
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        jobDescription: jobDescription.trim(),
                    }),
                }
            );

            const data = await readJson(response);

            if (response.status === 401 || response.status === 403) {
                forceLogin();
                return;
            }

            if (!response.ok) {
                throw new Error(
                    data.message || `Analysis failed. Status: ${response.status}`
                );
            }

            if (!data.analysis) {
                throw new Error(
                    "The server response did not contain analysis results."
                );
            }

            if (!data.atsResult) {
                throw new Error(
                    "The server response did not contain ATS results. Check the backend ATS integration."
                );
            }

            setSelectedAnalysis(data.analysis);
            setSelectedATSResult(data.atsResult);
            setLatestScore(data.analysis.overallScore);
            setAnalysisCount((count) => count + 1);
            setAnalysisHistory((current) => [
                {
                    _id: "",
                    resumeId: {
                        _id: selectedResumeForAnalysis._id,
                        fileName: selectedResumeForAnalysis.fileName,
                        fileType: selectedResumeForAnalysis.fileType,
                    },
                    jobDescription: jobDescription.trim(),
                    overallScore: data.analysis!.overallScore,
                    atsScore: data.atsResult!.atsScore,
                    analysis: data.analysis!,
                    atsDetails: data.atsResult!,
                    createdAt: new Date().toISOString(),
                },
                ...current,
            ]);
        } catch (error) {
            console.error("Resume analysis error:", error);

            setAnalysisError(
                error instanceof Error
                    ? error.message
                    : "Analysis failed. Please try again."
            );
        } finally {
            setAnalyzingResumeId(null);
        }
    };

    const handleViewHistory = (item: AnalysisHistoryItem) => {
        setSelectedAnalysis(item.analysis);
        setSelectedATSResult(item.atsDetails);
        setAnalysisResumeName(
            item.resumeId?.fileName || "Previously analyzed resume"
        );
        setLatestScore(item.overallScore);
        setSelectedResumeForAnalysis(null);
        setAnalysisError("");
        setActiveSection("analysis");
    };

    const closeAnalysisResults = () => {
        setSelectedAnalysis(null);
        setSelectedATSResult(null);
        setSelectedResumeForAnalysis(null);
        setAnalysisResumeName("");
        setJobDescription("");
        setAnalysisError("");
        setActiveSection("resumes");
    };

    if (loading) {
        return <p>Loading...</p>;
    }

    const getScoreLabel = (score: number) => {
        if (score >= 80) return "Strong Match";
        if (score >= 60) return "Moderate Match";
        if (score >= 40) return "Needs Improvement";
        return "Low Match";
    };

    return (
        <div className="dashboard-page">
            <aside className="dashboard-sidebar">
                <div className="dashboard-logo">
                    Resu<span>Match</span>
                </div>

                <nav className="dashboard-nav">
                    <a
                        href="#dashboard"
                        className={`nav-item ${activeSection === "dashboard" ? "active" : ""}`}
                        onClick={(event) => {
                            event.preventDefault();
                            setActiveSection("dashboard");
                            setAnalysisError("");
                        }}
                    >
                        <span>🏠</span>
                        Dashboard
                    </a>

                    <a
                        href="#my-resumes"
                        className={`nav-item ${activeSection === "resumes" || activeSection === "analysis" ? "active" : ""}`}
                        onClick={(event) => {
                            event.preventDefault();
                            setActiveSection("resumes");
                            setAnalysisError("");
                        }}
                    >
                        <span>📄</span>
                        My Resumes
                    </a>

                    <a
                        href="#analysis-history"
                        className={`nav-item ${activeSection === "history" ? "active" : ""}`}
                        onClick={(event) => {
                            event.preventDefault();
                            setActiveSection("history");
                            setAnalysisError("");
                        }}
                    >
                        <span>📊</span>
                        Analysis History
                    </a>
                </nav>
            </aside>

            <main className="dashboard-main">
                <header className="dashboard-header">
                    <div>
                        <h1>
                            {activeSection === "dashboard"
                                ? "Dashboard"
                                : activeSection === "resumes"
                                    ? "My Resumes"
                                    : activeSection === "analysis"
                                        ? "Resume Analysis"
                                        : activeSection === "profile"
                                            ? "My Profile"
                                            : "Analysis History"}
                        </h1>

                        <p>
                            {activeSection === "dashboard"
                                ? "Manage your resumes and track your progress."
                                : activeSection === "resumes"
                                    ? "View and manage your uploaded resumes."
                                    : activeSection === "analysis"
                                        ? "Understand your resume and discover ways to improve it."
                                        : activeSection === "profile"
                                            ? "View your account information."
                                            : "Review your previous resume analyses."}
                        </p>
                    </div>

                    <div className="profile-section">
                        <button
                            type="button"
                            className="profile-trigger"
                            onClick={() =>
                                setShowProfileMenu((previous) => !previous)
                            }
                        >
                            <div className="profile-avatar">
                                {user?.name?.charAt(0).toUpperCase() || "U"}
                            </div>

                            <div className="profile-info">
                                <span>{user?.name || "User"}</span>
                                <small>Job Seeker</small>
                            </div>
                        </button>

                        {showProfileMenu && (
                            <div className="profile-dropdown">
                                <div className="dropdown-user">
                                    <strong>{user?.name || "User"}</strong>
                                    <small>{user?.email || "Email unavailable"}</small>
                                </div>

                                <button
                                    type="button"
                                    onClick={() => {
                                        setActiveSection("profile");
                                        setShowProfileMenu(false);
                                    }}
                                >
                                    👤 Profile
                                </button>

                                <button
                                    type="button"
                                    onClick={() => {
                                        setShowProfileMenu(false);
                                        setShowLogoutConfirm(true);
                                    }}
                                >
                                    <FiPower /> Logout
                                </button>
                            </div>
                        )}
                    </div>
                </header>

                {showLogoutConfirm && (
                    <div className="logout-overlay">
                        <div className="logout-modal">
                            <h2>Are you sure you want to logout?</h2>
                            <p>You will need to login again to access your account.</p>

                            <div className="logout-actions">
                                <button
                                    type="button"
                                    className="cancel-button"
                                    onClick={() => setShowLogoutConfirm(false)}
                                >
                                    Cancel
                                </button>

                                <button
                                    type="button"
                                    className="confirm-logout-button"
                                    onClick={handleLogout}
                                >
                                    Logout
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {activeSection === "profile" && (
                    <section className="user-profile-section">
                        <div className="user-profile-card">
                            <div className="user-profile-avatar">
                                {user?.name?.charAt(0).toUpperCase() || "U"}
                            </div>

                            <h2>{user?.name || "User"}</h2>
                            <p className="user-profile-role">Job Seeker</p>

                            <div className="user-profile-details">
                                <div className="user-profile-detail">
                                    <span>Full Name</span>
                                    <strong>{user?.name || "Not available"}</strong>
                                </div>

                                <div className="user-profile-detail">
                                    <span>Email Address</span>
                                    <strong>{user?.email || "Not available"}</strong>
                                </div>

                                <div className="user-profile-detail">
                                    <span>Account Type</span>
                                    <strong>Job Seeker</strong>
                                </div>
                            </div>
                        </div>
                    </section>
                )}

                {activeSection === "dashboard" && (
                    <>
                        <section className="welcome-section">
                            <h2>Welcome back, {user?.name || "User"} 👋</h2>
                            <p>
                                Upload your resume and get AI-powered insights to improve it.
                            </p>
                        </section>

                        <div className="stats-container">
                            <div className="stat-card">
                                <div className="stat-icon">📊</div>
                                <div>
                                    <p>Latest Resume Score</p>
                                    <h3>
                                        {latestScore !== null
                                            ? `${latestScore}/100`
                                            : "--"}
                                    </h3>
                                </div>
                            </div>

                            <div className="stat-card">
                                <div className="stat-icon">📄</div>
                                <div>
                                    <p>Resumes</p>
                                    <h3>{resumes.length}</h3>
                                </div>
                            </div>

                            <div className="stat-card">
                                <div className="stat-icon">🔍</div>
                                <div>
                                    <p>Analyses this session</p>
                                    <h3>{analysisCount}</h3>
                                </div>
                            </div>
                        </div>

                        <section className="upload-section">
                            <h2>Upload Your Resume</h2>
                            <p>Select your resume to start the analysis.</p>

                            <input
                                ref={fileInputRef}
                                type="file"
                                accept=".pdf,.docx,.jpg,.jpeg,.png"
                                disabled={uploading}
                                onChange={(event) => {
                                    const file = event.target.files?.[0] ?? null;

                                    setSelectedFile(file);
                                    setUploadMessage("");

                                    if (file) {
                                        const error = validateFile(file);
                                        if (error) setUploadMessage(error);
                                    }
                                }}
                            />

                            {selectedFile && (
                                <div className="selected-file">
                                    <p>File: {selectedFile.name}</p>
                                    <p>
                                        Size:{" "}
                                        {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB
                                    </p>
                                </div>
                            )}

                            <button
                                type="button"
                                onClick={handleUpload}
                                disabled={uploading}
                            >
                                {uploading ? "Uploading..." : "Upload Resume"}
                            </button>

                            {uploadMessage && (
                                <p className="upload-message" role="status">
                                    {uploadMessage}
                                </p>
                            )}
                        </section>
                    </>
                )}

                {activeSection === "resumes" && (
                    <section className="resumes-section">
                        <h2>My Resumes</h2>

                        {resumes.length === 0 ? (
                            <p>No resumes uploaded yet.</p>
                        ) : (
                            <div className="resume-list">
                                {resumes.map((resume) => (
                                    <div className="resume-card" key={resume._id}>
                                        <div>
                                            <h3>{resume.fileName}</h3>
                                            <p>{resume.fileType}</p>
                                            <p>
                                                Uploaded:{" "}
                                                {new Date(resume.createdAt).toLocaleDateString()}
                                            </p>
                                        </div>

                                        <div className="resume-actions">
                                            <button
                                                type="button"
                                                className="resume-menu-button"
                                                aria-label={`Options for ${resume.fileName}`}
                                                aria-expanded={openMenuId === resume._id}
                                                onClick={() =>
                                                    setOpenMenuId((current) =>
                                                        current === resume._id
                                                            ? null
                                                            : resume._id
                                                    )
                                                }
                                            >
                                                &#8942;
                                            </button>

                                            {openMenuId === resume._id && (
                                                <div className="resume-dropdown">
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setOpenMenuId(null);
                                                            void handleViewResume(resume._id);
                                                        }}
                                                    >
                                                        View Resume
                                                    </button>

                                                    <button
                                                        type="button"
                                                        disabled={analyzingResumeId !== null}
                                                        onClick={() => {
                                                            setOpenMenuId(null);
                                                            handleAnalyzeResume(resume);
                                                        }}
                                                    >
                                                        Analyze Resume
                                                    </button>

                                                    <button
                                                        type="button"
                                                        disabled={deletingResumeId !== null}
                                                        onClick={() => {
                                                            setDeleteError("");
                                                            setResumeToDelete(resume._id);
                                                            setOpenMenuId(null);
                                                        }}
                                                    >
                                                        Delete Resume
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </section>
                )}

                {activeSection === "history" && (
                    <section className="history-section">
                        <div className="section-heading">
                            <h2>Previous Analyses</h2>
                            <span>{analysisHistory.length} analyses</span>
                        </div>

                        {historyLoading ? (
                            <div className="history-message">
                                Loading your analysis history...
                            </div>
                        ) : historyError ? (
                            <div className="history-error" role="alert">
                                {historyError}
                                <button
                                    type="button"
                                    onClick={() =>
                                        setHistoryRefresh((previous) => previous + 1)
                                    }
                                >
                                    Try Again
                                </button>
                            </div>
                        ) : analysisHistory.length === 0 ? (
                            <div className="history-empty">
                                <h3>No analysis history yet</h3>
                                <p>
                                    Your completed resume analyses will appear here.
                                </p>
                            </div>
                        ) : (
                            <div className="history-list">
                                {analysisHistory.map((item) => (
                                    <div className="history-card" key={item._id}>
                                        <div className="history-card-info">
                                            <h3>
                                                {item.resumeId?.fileName ||
                                                    "Previously analyzed resume"}
                                            </h3>

                                            <p>
                                                Analyzed on:{" "}
                                                {new Date(item.createdAt).toLocaleString()}
                                            </p>

                                            <p>
                                                Overall Score: {item.overallScore}/100
                                            </p>
                                        </div>

                                        <div className="history-card-actions">
                                            <div className="history-ats-score">
                                                <span>ATS Score</span>
                                                <strong>{item.atsScore}/100</strong>
                                            </div>

                                            <button
                                                type="button"
                                                onClick={() => handleViewHistory(item)}
                                            >
                                                View Analysis
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </section>
                )}

                {activeSection === "analysis" &&
                    selectedResumeForAnalysis &&
                    !selectedAnalysis &&
                    !analyzingResumeId && (
                        <section className="analysis-input-section">
                            <h2>Job Description</h2>

                            <p>
                                Add the job description to calculate how closely your
                                resume matches the role.
                            </p>

                            <textarea
                                value={jobDescription}
                                onChange={(event) =>
                                    setJobDescription(event.target.value)
                                }
                                placeholder="Paste the complete job description here..."
                                rows={8}
                                disabled={analyzingResumeId !== null}
                            />

                            <button
                                type="button"
                                onClick={runResumeAnalysis}
                                disabled={
                                    analyzingResumeId !== null ||
                                    !jobDescription.trim()
                                }
                            >
                                Analyze Resume
                            </button>
                        </section>
                    )}

                {activeSection === "analysis" && analyzingResumeId && (
                    <section className="analysis-status" role="status">
                        <h2>Analyzing your resume...</h2>
                        <p>
                            Please wait while the AI reviews your resume and checks
                            it against the job description.
                        </p>
                    </section>
                )}

                {activeSection === "analysis" && analysisError && (
                    <section className="analysis-error" role="alert">
                        <h2>Analysis unavailable</h2>
                        <p>{analysisError}</p>

                        <button
                            type="button"
                            onClick={runResumeAnalysis}
                            disabled={analyzingResumeId !== null}
                        >
                            Try Again
                        </button>
                    </section>
                )}

                {activeSection === "analysis" &&
                    selectedAnalysis &&
                    selectedATSResult && (
                        <section className="analysis-results">
                            <div className="analysis-results-header">
                                <div>
                                    <h2>Resume Analysis Results</h2>
                                    <p>{analysisResumeName}</p>
                                </div>

                                <button
                                    type="button"
                                    onClick={closeAnalysisResults}
                                >
                                    Close Results
                                </button>
                            </div>

                            <section className="ats-results-card">
                                <div className="ats-heading">
                                    <div>
                                        <p className="ats-eyebrow">
                                            JOB DESCRIPTION MATCH
                                        </p>
                                        <h2>ATS Compatibility Score</h2>
                                        <p>
                                            How closely your resume matches the
                                            provided job description.
                                        </p>
                                    </div>

                                    <div className="ats-score-circle">
                                        <strong>
                                            {selectedATSResult.atsScore}
                                            <small>/100</small>
                                        </strong>
                                    </div>
                                </div>

                                <div className="ats-progress-track">
                                    <div
                                        className="ats-progress-fill"
                                        style={{
                                            width: `${Math.min(100, Math.max(0, selectedATSResult.atsScore))}%`,
                                        }}
                                    />
                                </div>

                                <div className="ats-score-footer">
                                    <span>
                                        {getScoreLabel(selectedATSResult.atsScore)}
                                    </span>
                                    <span>
                                        {selectedATSResult.atsScore}% match
                                    </span>
                                </div>

                                <div className="ats-breakdown">
                                    <div className="ats-breakdown-item">
                                        <span>Skills matched</span>
                                        <strong>
                                            {selectedATSResult.breakdown.skills.matched}/
                                            {selectedATSResult.breakdown.skills.total}
                                        </strong>
                                    </div>

                                    <div className="ats-breakdown-item">
                                        <span>Keywords matched</span>
                                        <strong>
                                            {selectedATSResult.breakdown.keywords.matched}/
                                            {selectedATSResult.breakdown.keywords.total}
                                        </strong>
                                    </div>
                                </div>
                            </section>

                            <div className="ats-details-grid">
                                <div className="ats-detail-card">
                                    <h3>
                                        <span className="ats-status-dot matched-dot" />
                                        Matched Skills
                                        <span className="ats-count">
                                            {selectedATSResult.matchedSkills?.length || 0}
                                        </span>
                                    </h3>

                                    {selectedATSResult.matchedSkills?.length ? (
                                        <div className="ats-tag-list">
                                            {selectedATSResult.matchedSkills.map((item, index) => (
                                                <span
                                                    className="ats-tag matched-tag"
                                                    key={`matched-skill-${index}`}
                                                >
                                                    {item}
                                                </span>
                                            ))}
                                        </div>
                                    ) : (
                                        <p className="ats-empty">
                                            No matching skills found.
                                        </p>
                                    )}
                                </div>

                                <div className="ats-detail-card">
                                    <h3>
                                        <span className="ats-status-dot missing-dot" />
                                        Missing Skills
                                        <span className="ats-count">
                                            {selectedATSResult.missingSkills?.length || 0}
                                        </span>
                                    </h3>

                                    {selectedATSResult.missingSkills?.length ? (
                                        <div className="ats-tag-list">
                                            {selectedATSResult.missingSkills.map((item, index) => (
                                                <span
                                                    className="ats-tag missing-tag"
                                                    key={`missing-skill-${index}`}
                                                >
                                                    {item}
                                                </span>
                                            ))}
                                        </div>
                                    ) : (
                                        <p className="ats-empty">
                                            No missing skills found.
                                        </p>
                                    )}
                                </div>

                                <div className="ats-detail-card">
                                    <h3>
                                        <span className="ats-status-dot matched-dot" />
                                        Matched Keywords
                                        <span className="ats-count">
                                            {selectedATSResult.matchedKeywords?.length || 0}
                                        </span>
                                    </h3>

                                    {selectedATSResult.matchedKeywords?.length ? (
                                        <div className="ats-tag-list">
                                            {selectedATSResult.matchedKeywords.map((item, index) => (
                                                <span
                                                    className="ats-tag matched-tag"
                                                    key={`matched-keyword-${index}`}
                                                >
                                                    {item}
                                                </span>
                                            ))}
                                        </div>
                                    ) : (
                                        <p className="ats-empty">
                                            No matching keywords found.
                                        </p>
                                    )}
                                </div>

                                <div className="ats-detail-card">
                                    <h3>
                                        <span className="ats-status-dot missing-dot" />
                                        Missing Keywords
                                        <span className="ats-count">
                                            {selectedATSResult.missingKeywords?.length || 0}
                                        </span>
                                    </h3>

                                    {selectedATSResult.missingKeywords?.length ? (
                                        <div className="ats-tag-list">
                                            {selectedATSResult.missingKeywords.map((item, index) => (
                                                <span
                                                    className="ats-tag missing-tag"
                                                    key={`missing-keyword-${index}`}
                                                >
                                                    {item}
                                                </span>
                                            ))}
                                        </div>
                                    ) : (
                                        <p className="ats-empty">
                                            No missing keywords found.
                                        </p>
                                    )}
                                </div>
                            </div>

                            <div className="analysis-score-card">
                                <p>Overall Resume Quality Score</p>

                                <h3>
                                    {selectedAnalysis.overallScore}/100
                                </h3>

                                <div
                                    className="analysis-score-track"
                                    role="progressbar"
                                    aria-label="Overall resume quality score"
                                    aria-valuemin={0}
                                    aria-valuemax={100}
                                    aria-valuenow={selectedAnalysis.overallScore}
                                >
                                    <div
                                        className="analysis-score-fill"
                                        style={{
                                            width: `${Math.min(100, Math.max(0, selectedAnalysis.overallScore))}%`,
                                        }}
                                    />
                                </div>
                            </div>

                            <div className="analysis-summary">
                                <h3>AI Resume Summary</h3>
                                <p>{selectedAnalysis.summary}</p>
                            </div>

                            <div className="analysis-grid">
                                <div className="analysis-result-card">
                                    <h3>Strengths</h3>

                                    {selectedAnalysis.strengths?.length ? (
                                        <ul>
                                            {selectedAnalysis.strengths.map((item, index) => (
                                                <li key={index}>{item}</li>
                                            ))}
                                        </ul>
                                    ) : (
                                        <p>No strengths were returned.</p>
                                    )}
                                </div>

                                <div className="analysis-result-card">
                                    <h3>Areas to Improve</h3>

                                    {selectedAnalysis.weaknesses?.length ? (
                                        <ul>
                                            {selectedAnalysis.weaknesses.map((item, index) => (
                                                <li key={index}>{item}</li>
                                            ))}
                                        </ul>
                                    ) : (
                                        <p>No weaknesses were returned.</p>
                                    )}
                                </div>

                                <div className="analysis-result-card">
                                    <h3>Missing Sections</h3>

                                    {selectedAnalysis.missingSections?.length ? (
                                        <ul>
                                            {selectedAnalysis.missingSections.map((item, index) => (
                                                <li key={index}>{item}</li>
                                            ))}
                                        </ul>
                                    ) : (
                                        <p>No missing sections identified.</p>
                                    )}
                                </div>

                                <div className="analysis-result-card">
                                    <h3>Skills Found in Resume</h3>

                                    {selectedAnalysis.skillsFound?.length ? (
                                        <ul>
                                            {selectedAnalysis.skillsFound.map((item, index) => (
                                                <li key={index}>{item}</li>
                                            ))}
                                        </ul>
                                    ) : (
                                        <p>No skills were identified.</p>
                                    )}
                                </div>

                                <div className="analysis-result-card">
                                    <h3>Detected Sections</h3>

                                    {selectedAnalysis.detectedSections?.length ? (
                                        <ul>
                                            {selectedAnalysis.detectedSections.map((item, index) => (
                                                <li key={index}>{item}</li>
                                            ))}
                                        </ul>
                                    ) : (
                                        <p>No sections were identified.</p>
                                    )}
                                </div>

                                <div className="analysis-result-card">
                                    <h3>Suggestions</h3>

                                    {selectedAnalysis.suggestions?.length ? (
                                        <ul>
                                            {selectedAnalysis.suggestions.map((item, index) => (
                                                <li key={index}>{item}</li>
                                            ))}
                                        </ul>
                                    ) : (
                                        <p>No suggestions were returned.</p>
                                    )}
                                </div>
                            </div>
                        </section>
                    )}

                {resumeToDelete !== null && (
                    <div
                        className="delete-modal-overlay"
                        onMouseDown={(event) => {
                            if (
                                event.target === event.currentTarget &&
                                deletingResumeId === null
                            ) {
                                setResumeToDelete(null);
                                setDeleteError("");
                            }
                        }}
                    >
                        <div
                            className="delete-modal"
                            role="dialog"
                            aria-modal="true"
                            aria-labelledby="delete-modal-title"
                        >
                            <div className="delete-modal-icon">
                                <FiTrash2 size={24} />
                            </div>

                            <h2 id="delete-modal-title">Delete resume?</h2>

                            <p>
                                Are you sure you want to delete this resume?
                                This action cannot be undone.
                            </p>

                            {deleteError && (
                                <p className="delete-modal-error" role="alert">
                                    {deleteError}
                                </p>
                            )}

                            <div className="delete-modal-actions">
                                <button
                                    type="button"
                                    className="delete-cancel-btn"
                                    disabled={deletingResumeId !== null}
                                    onClick={() => {
                                        setResumeToDelete(null);
                                        setDeleteError("");
                                    }}
                                >
                                    Cancel
                                </button>

                                <button
                                    type="button"
                                    className="delete-confirm-btn"
                                    disabled={deletingResumeId !== null}
                                    onClick={() => {
                                        if (resumeToDelete !== null) {
                                            void handleDeleteResume(resumeToDelete);
                                        }
                                    }}
                                >
                                    {deletingResumeId === resumeToDelete
                                        ? "Deleting..."
                                        : "Delete resume"}
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </main>
        </div>
    );
}

export default Dashboard;
