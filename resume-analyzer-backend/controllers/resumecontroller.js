const { PDFParse } = require("pdf-parse");

const { calculateATSScore } = require("../services/atsScoring");
const mammoth = require("mammoth");
const Resume = require("../models/resume");
const fs = require("fs");
const path = require("path");
const { createWorker } = require("tesseract.js");

const ResumeAnalysis = require("../models/resumeAnalysis");
const {
    analyzeResumeText,
    analyzeJobMatch,
} = require("../services/resumeAnalysisService");

const uploadResume = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                message: "Please upload a resume",
            });
        }

        const extension = path.extname(req.file.originalname).toLowerCase();

        let extractedText = "";


        if (extension === ".pdf") {
            const fileBuffer = fs.readFileSync(req.file.path);
            const parser = new PDFParse({ data: fileBuffer });

            try {
                const pdfData = await parser.getText();
                extractedText = pdfData.text || "";
            } finally {
                await parser.destroy();
            }
        }

        else if (extension === ".docx") {
            const result = await mammoth.extractRawText({
                path: req.file.path,
            });

            extractedText = result.value;
        }
        else if (
            extension === ".jpg" ||
            extension === ".jpeg" ||
            extension === ".png"
        ) {
            const worker = await createWorker("eng");

            const result = await worker.recognize(req.file.path);

            extractedText = result.data.text;

            await worker.terminate();
        }

        console.log("File type:", extension);
        console.log("Extracted text length:", extractedText.length);
        console.log("Extracted text preview:", JSON.stringify(extractedText.slice(0, 500)));


        const resume = await Resume.create({
            userId: req.user.userId,
            fileName: req.file.originalname,
            filePath: req.file.path,
            fileType: req.file.mimetype,
            extractedText: extractedText,
        });

        res.status(201).json({
            message: "Resume uploaded and text extracted successfully",
            resume,
        });
    } catch (error) {
        console.error("Resume upload error:", error);

        res.status(500).json({
            message: error.message,
        });
    }
};
const getUserResumes = async (req, res) => {
    try {
        const resumes = await Resume.find({
            userId: req.user.userId,
        }).sort({ createdAt: -1 });

        res.status(200).json({
            resumes,
        });
    } catch (error) {
        console.error("Get resumes error:", error);

        res.status(500).json({
            message: "Server error while fetching resumes",
        });
    }
};

const viewResume = async (req, res) => {
    try {
        const resume = await Resume.findOne({
            _id: req.params.id,
            userId: req.user.userId,
        });

        if (!resume) {
            return res.status(404).json({
                message: "Resume not found",
            });
        }

        const filePath = path.resolve(resume.filePath);

        if (!fs.existsSync(filePath)) {
            return res.status(404).json({
                message: "Resume file not found",
            });
        }

        const isDownload = req.query.download === "true";

        res.setHeader(
            "Content-Disposition",
            `${isDownload ? "attachment" : "inline"}; filename="${path.basename(resume.fileName)}"`
        );

        return res.sendFile(filePath);
    } catch (error) {
        console.error("View resume error:", error);

        return res.status(500).json({
            message: "Server error while opening resume",
        });
    }
};

const deleteResume = async (req, res) => {
    try {
        const resume = await Resume.findOne({
            _id: req.params.id,
            userId: req.user.userId,
        });

        if (!resume) {
            return res.status(404).json({
                message: "Resume not found",
            });
        }

        await Resume.findByIdAndDelete(resume._id);

        const filePath = path.resolve(resume.filePath);

        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
        }

        return res.status(200).json({
            message: "Resume deleted successfully",
        });
    } catch (error) {
        console.error("Delete resume error:", error);

        return res.status(500).json({
            message: "Server error while deleting resume",
        });
    }
};



const analyzeResume = async (req, res) => {
    try {
        const resume = await Resume.findOne({
            _id: req.params.id,
            userId: req.user.userId,
        });

        if (!resume) {
            return res.status(404).json({
                message: "Resume not found",
            });
        }

        if (!resume.extractedText || !resume.extractedText.trim()) {
            return res.status(400).json({
                message: "No extracted text available in this resume",
            });
        }

        const jobDescription = req.body?.jobDescription;

        if (
            typeof jobDescription !== "string" ||
            jobDescription.trim().length < 50 ||
            jobDescription.trim().split(/\s+/).length < 8
        ) {
            return res.status(400).json({
                message: "Please enter a complete job description with at least 50 characters and 8 words.",
            });
        }

        const cleanJobDescription = jobDescription.trim();

        // Calculate rule-based ATS matching.
        const atsResult = calculateATSScore(
            resume.extractedText,
            cleanJobDescription
        );

        // Run resume review and AI job matching.
        // Both AI functions receive the resume; the matching function
        // also receives the actual job description.
        const [analysis, aiMatch] = await Promise.all([
            analyzeResumeText(resume.extractedText),
            analyzeJobMatch(
                resume.extractedText,
                cleanJobDescription
            ),
        ]);

        // Save all results in MongoDB.
        const history = await ResumeAnalysis.create({
            userId: req.user.userId,
            resumeId: resume._id,
            jobDescription: cleanJobDescription,
            overallScore: analysis.overallScore,
            atsScore: atsResult.atsScore,
            analysis,
            atsDetails: atsResult,
            aiMatch,
        });

        return res.status(200).json({
            message: "Resume analyzed successfully",
            resumeId: resume._id,
            historyId: history._id,
            analysis,
            atsResult,
            aiMatch,
        });

    } catch (error) {
        console.error("Resume analysis error:", error);

        return res.status(500).json({
            message: "Failed to analyze resume",
            error: error.message,
        });
    }
};

const getAnalysisHistory = async (req, res) => {
    try {
        const history = await ResumeAnalysis.find({
            userId: req.user.userId,
        })
            .populate("resumeId", "fileName fileType")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            history,
        });
    } catch (error) {
        console.error("Get analysis history error:", error);

        return res.status(500).json({
            message: "Failed to fetch analysis history",
        });
    }
};





module.exports = { uploadResume, getUserResumes, deleteResume, viewResume, analyzeResume, getAnalysisHistory };