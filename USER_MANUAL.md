# LabelCheck User Manual

## Table of Contents
1. [Introduction](#introduction)
2. [Getting Started](#getting-started)
3. [User Roles & Features](#user-roles--features)
4. [Feature Guides](#feature-guides)
5. [Troubleshooting](#troubleshooting)

---

## Introduction

**LabelCheck** is an Android mobile application that helps schools analyze nutritional labels on food products. The app uses OCR technology to scan nutrition facts panels and automatically classify products into three health categories: **GREEN** (Healthy), **YELLOW** (Moderate), and **RED** (Unhealthy), based on DepEd Order No. 13 s. 2017 guidelines.

Key features include scanning nutrition labels, automatic analysis, health classification, scan history tracking, school management, reporting system, interactive map, and data export.

---

## Getting Started

### First Time Setup

1. **Download and Install**
   - Install the LabelCheck app on your Android device
   - Open the app after installation

2. **Login Options**
   - **Regular Login**: Enter your username and password (provided by your administrator)
   - **Anonymous/Guest Login**: Tap "Continue as Guest" to use the app without an account
   - **Forgot Password**: Contact your system administrator for password reset

3. **Language Settings**
   - The app supports English and Tagalog
   - Change language in Settings (More tab → Settings)

---

## User Roles & Features

### 1. **Guest/Anonymous User**

**Features:**
- 📷 Scan nutrition labels
- 📜 View own scan history (stored locally) and all schools' history
- 📋 Submit reports for RED category products
- 🗺️ View school map with compliance status
- ⚙️ Access settings and language preferences

**Available Screens:**
- **Home**: Quick actions and DepEd guidelines
- **History**: View and filter scan history
- **Scan**: Capture and analyze nutrition labels
- **Map**: View school locations and compliance
- **More**: Settings, profile, and help

---

### 2. **School Administrator (Admin)**

**All Guest features, plus:**
- 📊 Export scan history for their school to Excel
- 📜 View scan history for their school only

**Available Screens:**
- **Home**: Quick actions and guidelines
- **History**: View and manage school's scan history
- **Scan**: Capture and analyze nutrition labels
- **More**: Settings, export, and profile

---

### 3. **Super Administrator (Superadmin)**

**All Admin features, plus:**
- 🏫 Manage schools (add, edit, delete, deactivate)
- 📋 View and manage reports from guest users
- 📊 Export scan history for multiple selected schools
- 📈 View school statistics and compliance data
- 🗺️ View school map

**Available Screens:**
- **Home**: Quick actions and guidelines
- **Schools**: Manage all registered schools
- **Reports**: View and manage submitted reports
- **History**: View scan history for all schools
- **Map**: View school locations and compliance
- **More**: Settings, export, and profile

---

## Feature Guides

### Scanning Nutrition Labels

1. Open Scan screen → Tap "Take Photo" or "Select Image"
2. Capture/select image with clear nutrition facts panel
3. Tap "Scan Label" → Wait for OCR processing (2-5 seconds)
4. Review results: Overall category (GREEN/YELLOW/RED) and individual nutrients
5. If values are missing, enter them manually in the modal
6. Tap "Save Result" → Enter product name and category → Save

**Tips**: Ensure good lighting, keep label flat and in focus, avoid glare, hold camera steady.

---

### Viewing Scan History

1. Tap "History" tab → View all scanned products
2. Use filters: Category (Biscuit/Snack/Beverage), School (Superadmin only), Compliance (GREEN/YELLOW/RED)
3. Sort by: Newest, Oldest, A-Z, or Z-A
4. Tap any entry to view details and edit product name
5. Delete: Swipe left or use bulk selection mode

---

### Submitting Reports (Guest Users)

1. Scan a RED category product → "Report" button appears
2. Fill form: Reporter name (optional), school name, Philippine phone number, product name
3. Location validation: Must be within 500 meters of a registered school
4. Submit report → Reviewed by superadministrators

**Note**: Only RED products can be reported. Duplicate reports (same product/school within 24 hours) are prevented. Rate limit: 2 reports per 15 minutes.

---

### Managing Schools (Superadmin Only)

1. Tap "Schools" tab → View all schools with statistics
2. Tap any school for details, scan history, and compliance stats
3. Add School: Tap "Add School" → Enter username, password, school name, location (lat/lng), optional school head/teacher → Save
4. Edit School: Tap "Edit" → Update information, change password, activate/deactivate → Save
5. Delete School: Tap "Delete" → Confirm (Note: Schools with scan history cannot be deleted; deactivate instead)

---

### Managing Reports (Superadmin Only)

1. Tap "Reports" tab → View all reports → Filter by status (Pending/Reviewed/Resolved/Dismissed)
2. Tap any report for details: product image, scan results, reporter information
3. Update Status: Tap "Update Status" → Select status (Pending/Reviewed/Resolved/Dismissed) → Add admin notes → Save
4. View Statistics: Total reports, reports by status, top schools, trends

---

### Exporting Scan History

**For School Administrators:**
- Go to "More" tab → Tap "Export History" → File saved to Downloads folder
- Filename: `ScanHistory_[SchoolName]_[Date].xlsx`

**For Super Administrators:**
- Go to "More" tab → Tap "Export History" → Select schools → Tap "Export"
- File saved to Downloads folder
- Excel format with columns: Date & Time, Product Name, Category, Nutrient Values, Color/Status
- One sheet per school if multiple schools selected

---

### Using the Map Feature

1. Tap "Map" tab (Guest and Superadmin only) → View all registered schools
2. Color-coded pins: Green (GREEN compliance), Yellow (YELLOW), Red (RED), Gray (no data)
3. Tap markers for school name, last scan date, and compliance status
4. Navigate: Pinch to zoom, drag to pan, tap markers for details

---

## Troubleshooting

### Scanning Issues

**Problem**: "No nutrition facts detected"
- **Solution**: 
  - Ensure the image contains a nutrition facts panel
  - Check that the label is clearly visible
  - Try taking a new photo with better lighting
  - Make sure the text is not blurry

**Problem**: "Nutrition label unclear"
- **Solution**:
  - Improve lighting conditions
  - Hold the camera steady
  - Ensure the label is in focus
  - Try a different angle
  - Clean the camera lens

**Problem**: Missing values in scan results
- **Solution**:
  - Use the manual input modal to enter missing values
  - Check if the values are visible in the original image
  - Try scanning again with a clearer image

### Login Issues

**Problem**: "Invalid credentials"
- **Solution**:
  - Check username and password spelling
  - Contact your administrator to reset password
  - Ensure your account is active

**Problem**: Cannot login anonymously
- **Solution**:
  - Check internet connection
  - Restart the app
  - Contact support if issue persists

### History Issues

**Problem**: Scans not appearing in history
- **Solution**:
  - Ensure you saved the scan after scanning
  - Check if you're filtering by the correct school/category
  - Refresh the history screen
  - For guest users, check if you're viewing "All Schools" or "My History"

**Problem**: Cannot delete scans
- **Solution**:
  - Ensure you have permission (Admin can only delete their school's scans)
  - Check if you're in selection mode
  - Try refreshing the screen

### Export Issues

**Problem**: Export file not found
- **Solution**:
  - Check Downloads folder in file manager
  - Ensure you granted storage permissions

**Problem**: Export fails
- **Solution**:
  - Check internet connection
  - Ensure you have storage space
  - Try again later
  - Contact support if issue persists

### Report Issues

**Problem**: Cannot submit report
- **Solution**:
  - Ensure the product is classified as RED
  - Check if you're within 500 meters of a school (for location validation)
  - Verify phone number format (Philippine format required)
  - Check if you've exceeded rate limit (2 reports per 15 minutes)

**Problem**: "No schools found within range"
- **Solution**:
  - Enable location services
  - Ensure you're at a school location
  - Check if the school is registered in the system
  - Contact support if the school should be registered

### Map Issues

**Problem**: Map not loading
- **Solution**:
  - Check internet connection
  - Ensure location services are enabled
  - Restart the app
  - Check if you have map permissions

**Problem**: Schools not showing on map
- **Solution**:
  - Ensure schools have location data (latitude, longitude)
  - Zoom out to see more schools
  - Refresh the map
  - Check internet connection
