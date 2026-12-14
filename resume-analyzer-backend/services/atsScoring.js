
const skillList = [
    "javascript", "typescript", "react", "node.js", "express",
    "mongodb", "mysql", "sql", "java", "python", "c++", "c",
    "html", "css", "bootstrap", "tailwind", "redux",
    "spring boot", "spring", "hibernate", "git", "github",
    "rest api", "rest apis", "machine learning",
    "deep learning", "artificial intelligence", "data structures",
    "algorithms", "oop", "data analysis", "pandas", "numpy",
    "tensorflow", "pytorch", "docker", "aws", "linux",
    "communication", "problem solving"
];

const stopWords = new Set([
    "the", "and", "for", "with", "you", "your", "our",
    "are", "was", "were", "will", "this", "that", "from",
    "have", "has", "had", "can", "all", "any", "who",
    "what", "when", "where", "how", "why", "not", "but",
    "job", "role", "work", "working", "team", "using",
    "ability", "required", "requirements", "responsibilities",
    "experience", "candidate", "looking", "strong", "good",
    "years", "year", "must", "should", "knowledge", "our",
    "their", "they", "them", "will", "within", "across",
    "about", "into", "from", "you", "your"
]);

function escapeRegex(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function containsPhrase(text, phrase) {
    const regex = new RegExp(
        `(^|[^a-z0-9])${escapeRegex(phrase)}($|[^a-z0-9])`,
        "i"
    );

    return regex.test(text);
}

function getKeywords(text) {
    const words = text.toLowerCase().match(/[a-z0-9]+/g) || [];

    return [...new Set(
        words.filter(word =>
            word.length >= 2 && !stopWords.has(word)
        )
    )];
}

function calculateATSScore(resumeText, jobDescription) {
    if (
        typeof resumeText !== "string" ||
        !resumeText.trim()
    ) {
        throw new Error("Resume text is required");
    }

    if (
        typeof jobDescription !== "string" ||
        !jobDescription.trim()
    ) {
        const error = new Error("Please provide a job description");
        error.statusCode = 400;
        throw error;
    }

    const job = jobDescription.trim().toLowerCase();

    // Reject very short or meaningless job descriptions.
    const meaningfulWords = getKeywords(job);

    if (job.length < 50 || meaningfulWords.length < 8) {
        const error = new Error(
            "Please enter a complete job description with at least 50 characters and 8 meaningful words."
        );
        error.statusCode = 400;
        throw error;
    }

    const resume = resumeText.toLowerCase();

    const requiredSkills = skillList.filter(skill =>
        containsPhrase(job, skill)
    );

    const matchedSkills = requiredSkills.filter(skill =>
        containsPhrase(resume, skill)
    );

    const missingSkills = requiredSkills.filter(skill =>
        !matchedSkills.includes(skill)
    );

    // Exclude recognized skill terms from general keyword matching.
    const skillWords = new Set(
        requiredSkills.flatMap(skill =>
            skill.match(/[a-z0-9]+/g) || []
        )
    );

    const jobKeywords = meaningfulWords.filter(
        word => !skillWords.has(word)
    );

    const resumeKeywords = new Set(getKeywords(resumeText));

    const matchedKeywords = jobKeywords.filter(word =>
        resumeKeywords.has(word)
    );

    const missingKeywords = jobKeywords.filter(word =>
        !resumeKeywords.has(word)
    );

    const skillPercentage = requiredSkills.length
        ? matchedSkills.length / requiredSkills.length
        : null;

    const keywordPercentage = jobKeywords.length
        ? matchedKeywords.length / jobKeywords.length
        : null;

    let score = 0;

    if (
        skillPercentage !== null &&
        keywordPercentage !== null
    ) {
        score =
            skillPercentage * 60 +
            keywordPercentage * 40;
    } else if (skillPercentage !== null) {
        score = skillPercentage * 100;
    } else if (keywordPercentage !== null) {
        score = keywordPercentage * 100;
    }

    return {
        atsScore: Math.round(score),

        breakdown: {
            skills: {
                matched: matchedSkills.length,
                total: requiredSkills.length
            },
            keywords: {
                matched: matchedKeywords.length,
                total: jobKeywords.length
            }
        },

        matchedSkills,
        missingSkills,
        matchedKeywords,
        missingKeywords
    };
}

module.exports = { calculateATSScore };
