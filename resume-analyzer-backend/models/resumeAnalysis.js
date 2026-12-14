const mongoose = require("mongoose");

const resumeAnalysisSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true,
        },

        resumeId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Resume",
            required: true,
            index: true,
        },

        jobDescription: {
            type: String,
            required: true,
            trim: true,
        },

        overallScore: {
            type: Number,
            min: 0,
            max: 100,
            required: true,
        },

        atsScore: {
            type: Number,
            min: 0,
            max: 100,
            required: true,
        },

        analysis: {
            type: mongoose.Schema.Types.Mixed,
            required: true,
        },

        atsDetails: {
            type: mongoose.Schema.Types.Mixed,
            required: true,
        },

        aiMatch: {
            type: mongoose.Schema.Types.Mixed,
            required: true,
        },
    },
    {
        timestamps: true,
    }
);

module.exports = mongoose.model("ResumeAnalysis", resumeAnalysisSchema);