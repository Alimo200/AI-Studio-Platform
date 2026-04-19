const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const multer = require('multer');
const { OpenAI } = require('openai');
const pdf = require('pdf-parse'); 

dotenv.config();
const app = express();
app.use(cors());
app.use(express.json());

const openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
});

const storage = multer.memoryStorage();
const upload = multer({ storage: storage });

app.post('/api/ai/chat', async (req, res) => {
    try {
        const { messages, systemPrompt } = req.body;
        
        const apiMessages = [];
        if (systemPrompt) {
            apiMessages.push({ role: "system", content: systemPrompt });
        }
        apiMessages.push(...messages);

        const response = await openai.chat.completions.create({
            model: "gpt-4o-mini",
            messages: apiMessages,
        });

        res.json({ message: response.choices[0].message.content });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Error in Chat Service" });
    }
});

app.post('/api/ai/ask', async (req, res) => {
    try {
        const { prompt, systemPrompt } = req.body;
        
        const apiMessages = [
            { role: "system", content: systemPrompt || "You are a helpful assistant." },
            { role: "user", content: prompt }
        ];

        const response = await openai.chat.completions.create({
            model: "gpt-4o-mini",
            messages: apiMessages,
        });

        res.json({ message: response.choices[0].message.content });
    } catch (error) {
        res.status(500).json({ message: "Error in Ask Service" });
    }
});

app.post('/api/ai/upload-image', upload.single('file'), async (req, res) => {
    try {
        const { prompt } = req.body;
        const file = req.file;

        if (!file) return res.status(400).json({ message: "No image uploaded" });

        const base64Image = file.buffer.toString('base64');

        const response = await openai.chat.completions.create({
            model: "gpt-4o", 
            messages: [
                {
                    role: "user",
                    content: [
                        { type: "text", text: prompt || "What is in this image?" },
                        {
                            type: "image_url",
                            image_url: { url: `data:${file.mimetype};base64,${base64Image}` }
                        }
                    ],
                },
            ],
        });

        res.json({ message: response.choices[0].message.content });
    } catch (error) {
        res.status(500).json({ message: "Error analyzing image" });
    }
});

app.post('/api/ai/upload-file', upload.single('file'), async (req, res) => {
    try {
        const { prompt } = req.body;
        const file = req.file;
        let fileContent = "";

        if (!file) return res.status(400).json({ message: "No file uploaded" });

        if (file.mimetype === 'application/pdf') {
            const data = await pdf(file.buffer);
            fileContent = data.text;
        } else {
            fileContent = file.buffer.toString('utf-8');
        }

        const response = await openai.chat.completions.create({
            model: "gpt-4o-mini",
            messages: [
                { role: "system", content: "You are analyzing a document provided by the user." },
                { role: "user", content: `Document Content:\n${fileContent}\n\nUser Question: ${prompt}` }
            ],
        });

        res.json({ message: response.choices[0].message.content });
    } catch (error) {
        res.status(500).json({ message: "Error processing file" });
    }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));