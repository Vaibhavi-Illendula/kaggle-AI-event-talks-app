// State management
let allEntries = [];
let parsedUpdates = []; // Flat list of individual updates
let selectedUpdateId = null;
let currentFilter = 'all';
let searchQuery = '';

// DOM Elements
const feedContainer = document.getElementById('feed-container');
const refreshBtn = document.getElementById('refresh-btn');
const refreshSpinner = document.getElementById('refresh-spinner');
const refreshIcon = document.getElementById('refresh-icon');
const refreshText = document.getElementById('refresh-text');
const searchInput = document.getElementById('search-input');
const filtersList = document.getElementById('filters-list');

// Composer Elements
const composerCard = document.getElementById('composer-card');
const composerEmptyState = document.getElementById('composer-empty-state');
const composerActiveArea = document.getElementById('composer-active-area');
const tweetPreviewText = document.getElementById('tweet-preview-text');
const tweetTextarea = document.getElementById('tweet-text');
const charRing = document.getElementById('char-ring');
const charCounter = document.getElementById('char-counter');
const tweetBtn = document.getElementById('tweet-btn');

// Mobile specific elements
const composerMobileToggle = document.getElementById('composer-mobile-toggle');
const composerToggleBtn = document.getElementById('composer-toggle-btn');

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    fetchReleaseNotes();
    setupEventListeners();
    checkMobileLayout();
});

// Window resize handler
window.addEventListener('resize', checkMobileLayout);

function checkMobileLayout() {
    if (window.innerWidth <= 1024) {
        composerMobileToggle.style.display = 'flex';
    } else {
        composerMobileToggle.style.display = 'none';
        composerCard.classList.remove('show-drawer');
        composerToggleBtn.textContent = 'Expand';
    }
}

// Fetch feed from Flask backend
async function fetchReleaseNotes() {
    toggleLoading(true);
    try {
        const response = await fetch('/api/feed');
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        const data = await response.json();
        if (data.status === 'success') {
            allEntries = data.entries;
            parseFeedEntries(allEntries);
            renderFeed();
            showToast('Release notes loaded successfully!', 'success');
        } else {
            throw new Error(data.message || 'Failed to fetch release notes');
        }
    } catch (error) {
        console.error('Error fetching release notes:', error);
        showToast(`Error: ${error.message}`, 'error');
        renderErrorState(error.message);
    } finally {
        toggleLoading(false);
    }
}

// Parse Atom HTML contents into individual granular updates
function parseFeedEntries(entries) {
    parsedUpdates = [];
    const parser = new DOMParser();

    entries.forEach((entry, entryIdx) => {
        const doc = parser.parseFromString(entry.content, 'text/html');
        const children = Array.from(doc.body.children);
        
        let currentType = 'Info';
        let currentElements = [];
        let subId = 0;

        function saveCurrentGroup() {
            if (currentElements.length > 0) {
                const contentHtml = currentElements.map(el => el.outerHTML).join('');
                const id = `${entry.id}_sub_${subId++}`;
                
                parsedUpdates.push({
                    id: id,
                    date: entry.title,
                    timestamp: entry.updated,
                    type: currentType.trim(),
                    contentHtml: contentHtml,
                    link: entry.link || 'https://cloud.google.com/bigquery/docs/release-notes'
                });
            }
        }

        children.forEach(child => {
            if (child.tagName.startsWith('H')) {
                saveCurrentGroup();
                currentType = child.textContent.trim();
                currentElements = [];
            } else {
                currentElements.push(child);
            }
        });
        
        // Save final group for this entry
        saveCurrentGroup();
    });
}

// Render feed list
function renderFeed() {
    const filtered = filterAndSearchUpdates();
    
    if (filtered.length === 0) {
        feedContainer.innerHTML = `
            <div class="empty-feed">
                <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/>
                </svg>
                <h3>No updates found</h3>
                <p>Try refining your search query or choosing a different filter tab.</p>
            </div>
        `;
        return;
    }

    // Group the filtered list by Date
    const grouped = {};
    filtered.forEach(item => {
        if (!grouped[item.date]) {
            grouped[item.date] = [];
        }
        grouped[item.date].push(item);
    });

    feedContainer.innerHTML = '';

    // Render group cards
    Object.keys(grouped).forEach(date => {
        const items = grouped[date];
        const card = document.createElement('article');
        card.className = 'date-group-card animate-fade-in';
        
        // Render header
        const formattedDate = new Date(items[0].timestamp).toLocaleDateString('en-US', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });

        let cardHtml = `
            <div class="date-header">
                <h2 class="date-title">${date}</h2>
                <span class="date-meta">${formattedDate}</span>
            </div>
            <div class="date-items-list">
        `;

        // Render items
        items.forEach(item => {
            const isSelected = item.id === selectedUpdateId;
            const badgeClass = getBadgeClass(item.type);
            
            cardHtml += `
                <div class="update-item ${isSelected ? 'selected' : ''}" data-id="${item.id}">
                    <div class="update-header">
                        <span class="type-badge ${badgeClass}">
                            ${getBadgeIcon(item.type)}
                            ${item.type}
                        </span>
                        <div class="selector-indicator" aria-hidden="true"></div>
                    </div>
                    <div class="update-body">
                        ${item.contentHtml}
                    </div>
                </div>
            `;
        });

        cardHtml += `</div>`;
        card.innerHTML = cardHtml;
        
        // Add click events to items
        card.querySelectorAll('.update-item').forEach(itemEl => {
            itemEl.addEventListener('click', () => {
                selectUpdate(itemEl.dataset.id);
            });
        });

        feedContainer.appendChild(card);
    });
}

// Helpers for styling type badges
function getBadgeClass(type) {
    const t = type.toLowerCase();
    if (t.includes('feature')) return 'feature';
    if (t.includes('issue') || t.includes('fix')) return 'issue';
    if (t.includes('deprecat')) return 'deprecation';
    if (t.includes('chang')) return 'changed';
    return 'info';
}

function getBadgeIcon(type) {
    const t = type.toLowerCase();
    // Feature icon (sparkle/star)
    if (t.includes('feature')) {
        return `<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>`;
    }
    // Issue/Fix icon (warning triangle)
    if (t.includes('issue') || t.includes('fix')) {
        return `<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z"/></svg>`;
    }
    // Deprecation icon (danger bin/ban)
    if (t.includes('deprecat')) {
        return `<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.47 2 2 6.47 2 12s4.47 10 10 10 10-4.47 10-10S17.53 2 12 2zm5 13.59L15.59 17 12 13.41 8.41 17 7 15.59 10.59 12 7 8.41 8.41 7 12 10.59 15.59 7 17 8.41 13.41 12 17 15.59z"/></svg>`;
    }
    // Changed/Modified icon (refresh/arrow)
    if (t.includes('chang')) {
        return `<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M19 8l-4 4h3c0 3.31-2.69 6-6 6-1.01 0-1.97-.25-2.8-.7l-1.46 1.46C8.97 19.54 10.43 20 12 20c4.42 0 8-3.58 8-8h3l-4-4zM6 12c0-3.31 2.69-6 6-6 1.01 0 1.97.25 2.8.7l1.46-1.46C15.03 4.46 13.57 4 12 4c-4.42 0-8 3.58-8 8H1l4 4 4-4H6z"/></svg>`;
    }
    // Info icon
    return `<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z"/></svg>`;
}

// Select an update card
function selectUpdate(id) {
    selectedUpdateId = id;
    
    // Toggle active classes on items
    document.querySelectorAll('.update-item').forEach(itemEl => {
        if (itemEl.dataset.id === id) {
            itemEl.classList.add('selected');
        } else {
            itemEl.classList.remove('selected');
        }
    });

    const update = parsedUpdates.find(u => u.id === id);
    if (update) {
        setupTweetComposer(update);
    }
}

// Prepare the Tweet composer panel
function setupTweetComposer(update) {
    composerEmptyState.style.display = 'none';
    composerActiveArea.style.display = 'flex';
    composerCard.classList.add('has-selection');

    // Extract text and remove excess HTML
    const plainText = getPlainText(update.contentHtml);
    
    // Formulate a beautiful summary with X character limits in mind
    // Prefix: 📢 New BigQuery [Type]! ([Date])
    // Suffix: [Link] #BigQuery #GoogleCloud
    const prefix = `📢 New BigQuery ${update.type}! (${update.date})\n\n`;
    const hashTags = `\n\n#BigQuery #GoogleCloud #DataEngineering`;
    const link = `\nDetails: ${update.link}`;
    
    // Calculate space left for the description
    // Twitter link counts as 23 characters automatically, but we compute literal length for preview
    const rawFixedLength = prefix.length + link.length + hashTags.length;
    const maxDescLength = 280 - rawFixedLength;
    
    let description = plainText;
    if (description.length > maxDescLength) {
        description = description.substring(0, maxDescLength - 3) + '...';
    }

    const defaultTweet = `${prefix}${description}${link}${hashTags}`;
    
    // Set initial text
    tweetTextarea.value = defaultTweet;
    
    // Trigger preview and character calculations
    updateTweetStats();
    
    // If in mobile layout, expand drawer
    if (window.innerWidth <= 1024) {
        composerCard.classList.add('show-drawer');
        composerToggleBtn.textContent = 'Collapse';
    }
}

// Strip HTML tags and clean up string
function getPlainText(html) {
    const temp = document.createElement('div');
    temp.innerHTML = html;
    
    // Clean up code blocks to show backticks
    temp.querySelectorAll('code').forEach(c => {
        c.replaceWith(`\`${c.textContent}\``);
    });

    // Clean up links to just keep text
    temp.querySelectorAll('a').forEach(a => {
        a.replaceWith(a.textContent);
    });

    // Remove empty spaces and join
    return temp.textContent.trim().replace(/\s+/g, ' ');
}

// Character Limit Math and Preview rendering
function updateTweetStats() {
    const text = tweetTextarea.value;
    
    // Twitter links are shortened to t.co which counts as 23 characters
    // We adjust character count for the HTTP link in X logic
    let adjustedLength = text.length;
    const urlPattern = /https?:\/\/[^\s]+/g;
    const urls = text.match(urlPattern);
    if (urls) {
        urls.forEach(url => {
            // Subtract url length and add 23
            adjustedLength = adjustedLength - url.length + 23;
        });
    }

    const maxChars = 280;
    const remaining = maxChars - adjustedLength;
    
    // Update counter text
    charCounter.textContent = remaining;

    // Update circular progress bar
    const ringRadius = 11;
    const circumference = 2 * Math.PI * ringRadius; // ~69.115
    const progress = Math.max(0, Math.min(adjustedLength, maxChars)) / maxChars;
    const strokeDashoffset = circumference - (progress * circumference);
    charRing.style.strokeDashoffset = strokeDashoffset;

    // Set colors based on remaining characters
    if (remaining < 0) {
        charCounter.className = 'char-limit-text danger';
        charRing.style.stroke = 'var(--type-deprecation)';
        tweetBtn.disabled = true;
    } else if (remaining <= 20) {
        charCounter.className = 'char-limit-text warning';
        charRing.style.stroke = 'var(--type-issue)';
        tweetBtn.disabled = false;
    } else {
        charCounter.className = 'char-limit-text';
        charRing.style.stroke = 'var(--twitter-blue)';
        tweetBtn.disabled = false;
    }

    // Update mock UI preview
    tweetPreviewText.textContent = text;
}

// Filter and search
function filterAndSearchUpdates() {
    return parsedUpdates.filter(update => {
        // Tab Filter
        let matchesType = true;
        if (currentFilter !== 'all') {
            const typeLower = update.type.toLowerCase();
            if (currentFilter === 'feature') {
                matchesType = typeLower.includes('feature');
            } else if (currentFilter === 'issue') {
                matchesType = typeLower.includes('issue') || typeLower.includes('fix');
            } else if (currentFilter === 'deprecation') {
                matchesType = typeLower.includes('deprecat');
            } else if (currentFilter === 'changed') {
                matchesType = typeLower.includes('chang');
            }
        }

        // Search Input Filter
        let matchesSearch = true;
        if (searchQuery) {
            const query = searchQuery.toLowerCase();
            const textContent = getPlainText(update.contentHtml).toLowerCase();
            matchesSearch = update.date.toLowerCase().includes(query) || 
                            update.type.toLowerCase().includes(query) || 
                            textContent.includes(query);
        }

        return matchesType && matchesSearch;
    });
}

// Setup events
function setupEventListeners() {
    // Refresh button click
    refreshBtn.addEventListener('click', () => {
        if (!refreshSpinner.style.display || refreshSpinner.style.display === 'none') {
            fetchReleaseNotes();
        }
    });

    // Search bar input
    searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value;
        renderFeed();
    });

    // Filter tabs click
    filtersList.addEventListener('click', (e) => {
        if (e.target.classList.contains('filter-chip')) {
            // Update active state
            filtersList.querySelectorAll('.filter-chip').forEach(c => c.classList.remove('active'));
            e.target.classList.add('active');
            
            currentFilter = e.target.dataset.type;
            renderFeed();
        }
    });

    // Live update composer during edits
    tweetTextarea.addEventListener('input', updateTweetStats);

    // X/Twitter Web Intent Trigger
    tweetBtn.addEventListener('click', () => {
        const text = tweetTextarea.value;
        const shareUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
        window.open(shareUrl, '_blank');
        showToast('Redirected to Twitter Compose!', 'success');
    });

    // Mobile drawer toggle click
    composerMobileToggle.addEventListener('click', () => {
        if (composerCard.classList.contains('show-drawer')) {
            composerCard.classList.remove('show-drawer');
            composerToggleBtn.textContent = 'Expand';
        } else {
            composerCard.classList.add('show-drawer');
            composerToggleBtn.textContent = 'Collapse';
        }
    });
}

// Toggle loading controls
function toggleLoading(isLoading) {
    if (isLoading) {
        refreshSpinner.style.display = 'inline-block';
        refreshIcon.style.display = 'none';
        refreshBtn.disabled = true;
        refreshText.textContent = 'Refreshing...';
    } else {
        refreshSpinner.style.display = 'none';
        refreshIcon.style.display = 'inline-block';
        refreshBtn.disabled = false;
        refreshText.textContent = 'Refresh';
    }
}

// Toast notification helper
function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    
    const icon = type === 'success' ? 
        `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14M22 4L12 14.01l-3-3"/></svg>` : 
        `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`;
        
    toast.innerHTML = `${icon} <span>${message}</span>`;
    container.appendChild(toast);
    
    // Auto remove toast from DOM after animation completes
    setTimeout(() => {
        toast.remove();
    }, 3000);
}

// Render error message inside the feed pane
function renderErrorState(errorMessage) {
    feedContainer.innerHTML = `
        <div class="empty-feed" style="border-color: rgba(239, 68, 68, 0.2);">
            <svg fill="none" stroke="var(--type-deprecation)" viewBox="0 0 24 24" style="width: 48px; height: 48px;">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/>
            </svg>
            <h3 style="color: var(--type-deprecation);">Unable to Fetch Release Notes</h3>
            <p>We encountered an issue connecting to the Google Cloud Feed API. Please check your internet connection and try again.</p>
            <p style="font-size: 0.8rem; font-family: var(--font-mono); color: var(--text-muted); margin-top: 10px; background-color: rgba(255,255,255,0.03); padding: 8px 12px; border-radius: 4px; max-width: 100%; word-break: break-all;">
                ${errorMessage}
            </p>
            <button class="btn btn-primary" onclick="fetchReleaseNotes()" style="margin-top: 15px;">
                Retry Fetching
            </button>
        </div>
    `;
}
