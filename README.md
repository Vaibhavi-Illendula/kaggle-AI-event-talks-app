# BigQuery Release Notes Explorer 🚀

A premium, modern web application built using **Python Flask** and **Vanilla HTML, CSS, and JavaScript** that fetches, parses, and displays the latest Google Cloud BigQuery Release Notes, with the ability to share specific updates to Twitter/X.

## 📋 Features

- **Live XML Fetching**: Connects directly to the official Google Cloud BigQuery feed (`https://docs.cloud.google.com/feeds/bigquery-release-notes.xml`).
- **Granular Update Parsing**: Automatically splits daily combined updates into individual, badge-categorized items (e.g., `Feature`, `Issue & Fix`, `Deprecation`, `Change`, `Info`).
- **Category Tabs & Full-text Search**: Real-time filtering by update type and search index (matches dates, tags, and description content).
- **Tweet Composer & Real-time Limit Monitor**:
  - Select any release card to auto-populate the tweet composer.
  - Real-time character limit progress ring (handles Twitter/X's 280-character limit dynamically, taking link shortening into account).
  - Preview tweet representation mimicking the X/Twitter timeline.
- **Rich Dark-Mode Aesthetics**: Premium CSS styling utilizing Google Font Outfit/Inter, glassmorphic layout, customizable scrollbars, gradient backgrounds, and micro-animations.

## 📁 Codebase Structure

```text
bigquery_release_notes/
├── app.py                  # Flask Web Server & API endpoint
├── templates/
│   └── index.html          # Semantic HTML layout
└── static/
    ├── css/
    │   └── style.css       # Premium CSS stylesheet
    └── js/
        └── main.js         # Frontend feed parser & Twitter composer logic
```

## ⚙️ How to Run

1. Open a terminal (e.g., PowerShell) and navigate to the project directory:
   ```bash
   cd C:\Users\illen\bigquery_release_notes
   ```
2. Start the Flask server:
   ```bash
   python app.py
   ```
3. Open your browser and navigate to:
   [http://127.0.0.1:5000](http://127.0.0.1:5000)
