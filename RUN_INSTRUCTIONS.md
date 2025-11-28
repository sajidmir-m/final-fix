# How to Run the AutoFix AI Project

This guide will help you run both the frontend and backend of the AutoFix AI application.

## Prerequisites

Before you start, make sure you have:
- **Node.js** (v16 or higher) - [Download here](https://nodejs.org/)
- **Python** (v3.8 or higher) - [Download here](https://www.python.org/)
- **npm** (comes with Node.js)

## Option 1: Run Frontend Only (Recommended for Quick Start)

The frontend works standalone with simulated code execution. This is the easiest way to get started.

### Steps:

1. **Open Terminal/Command Prompt** in the project root directory:
   ```bash
   cd C:\Users\SAJID\Desktop\fix-ai-main
   ```

2. **Install Dependencies**:
   ```bash
   npm install
   ```
   This will install all required packages (may take a few minutes).

3. **Start the Development Server**:
   ```bash
   npm run dev
   ```

4. **Open in Browser**:
   - The app will automatically open at: `http://localhost:8080`
   - Or manually navigate to: `http://localhost:8080`

5. **You're Ready!** 🎉
   - Write code in Python, JavaScript, TypeScript, or Java
   - Click "Run Once" to test your code
   - Click "Auto Repair" to automatically fix errors

## Option 2: Run with Backend (Full Functionality)

For actual Python code execution (not simulation), you need to run the backend server.

### Frontend Setup (Terminal 1):

1. **Navigate to project root**:
   ```bash
   cd C:\Users\SAJID\Desktop\fix-ai-main
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Start frontend**:
   ```bash
   npm run dev
   ```

### Backend Setup (Terminal 2):

1. **Navigate to backend directory**:
   ```bash
   cd C:\Users\SAJID\Desktop\fix-ai-main\backend
   ```

2. **Create virtual environment** (recommended):
   ```bash
   python -m venv venv
   ```

3. **Activate virtual environment**:
   - **Windows (PowerShell)**:
     ```powershell
     .\venv\Scripts\Activate.ps1
     ```
   - **Windows (CMD)**:
     ```cmd
     venv\Scripts\activate.bat
     ```
   - **Mac/Linux**:
     ```bash
     source venv/bin/activate
     ```

4. **Install Python dependencies**:
   ```bash
   pip install -r requirements.txt
   ```

5. **Start the backend server**:
   ```bash
   uvicorn main:app --reload --port 8000
   ```

6. **Backend will run at**: `http://localhost:8000`

### Connect Frontend to Backend:

1. **Create a `.env` file** in the project root (same folder as `package.json`):
   ```
   VITE_BACKEND_URL=http://localhost:8000
   ```

2. **Restart the frontend** (stop with Ctrl+C and run `npm run dev` again)

3. **Now the frontend will use the real Python backend!**

## Quick Commands Reference

### Frontend:
```bash
npm install          # Install dependencies (first time only)
npm run dev          # Start development server
npm run build        # Build for production
npm run lint         # Check for code issues
npm test             # Run tests
```

### Backend:
```bash
pip install -r requirements.txt    # Install dependencies
uvicorn main:app --reload          # Start server with auto-reload
uvicorn main:app --reload --port 8000  # Start on specific port
```

## Troubleshooting

### Port Already in Use:
If port 8080 is busy, Vite will automatically use the next available port (8081, 8082, etc.)

### Python Not Found:
- Make sure Python is installed: `python --version`
- On Windows, you might need to use `py` instead of `python`

### npm Install Fails:
- Try deleting `node_modules` folder and `package-lock.json`, then run `npm install` again
- Make sure you have Node.js v16 or higher

### Backend Connection Issues:
- Make sure backend is running on port 8000
- Check that `.env` file has correct URL
- Verify CORS is enabled (it should be by default)

## What Each Part Does:

- **Frontend** (`npm run dev`): React app with code editor, runs on port 8080
- **Backend** (`uvicorn main:app`): Python FastAPI server, runs on port 8000
- **Without backend**: Frontend uses simulated code execution (works for demo)
- **With backend**: Frontend executes real Python code (more accurate)

## Next Steps:

1. Open the app in your browser
2. Try the example code (binary search with bug)
3. Click "Auto Repair" to see it fix the code automatically!
4. Try writing your own code in different languages

Enjoy coding! 🚀

