# Interactive Map Setup Guide

## Overview
The LabelCheck app now includes an interactive map that shows school locations with color-coded pins based on their latest nutritional compliance status.

## Features
- **Color-coded pins**: GREEN (Healthy), YELLOW (Moderate), RED (Unhealthy), Gray (No Data)
- **Info windows**: Tap a pin to see school name, compliance status, and last scan date
- **Legend**: Shows what each color represents
- **Refresh button**: Updates the map data
- **User location**: Shows your current location on the map

## Setup Instructions

### 1. Google Maps API Key
To use the map feature, you need a Google Maps API key:

1. Go to the [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select an existing one
3. Enable the Maps SDK for Android
4. Create credentials (API key)
5. Replace `YOUR_GOOGLE_MAPS_API_KEY_HERE` in `android/app/build.gradle` with your actual API key

### 2. Database Setup
The map can work with sample data, but for real data:

1. Set up your PostgreSQL database
2. Run the server: `cd LabelCheckServer && npm start`
3. Add school data with location coordinates using the `add-sample-schools.js` script

### 3. School Location Format
School locations should be stored in the format: `"latitude,longitude"`
Example: `"40.7128,-74.0060"` for New York City

### 4. Testing
1. Start the mobile app: `npm run android` or `npm run ios`
2. Navigate to the Map tab
3. The map will show sample data if no API connection is available

## Sample Data
The map includes sample schools across the US:
- Lincoln High School (New York) - GREEN compliance
- Washington Elementary (Los Angeles) - YELLOW compliance  
- Franklin Middle School (Chicago) - RED compliance
- Jefferson Academy (Houston) - GREEN compliance
- Roosevelt Elementary (Atlanta) - No Data

## Troubleshooting

### Map not showing
- Check that you have a valid Google Maps API key
- Ensure location permissions are granted
- Verify internet connection

### No schools appearing
- Check if the backend server is running
- Verify school data has location coordinates
- Check the API endpoint `/auth/map/schools`

### Permission errors
- Ensure `ACCESS_FINE_LOCATION` and `ACCESS_COARSE_LOCATION` permissions are granted
- On iOS, add location usage description to Info.plist

## API Endpoint
The map uses the `/auth/map/schools` endpoint which returns:
```json
[
  {
    "school": "School Name",
    "coordinates": { "latitude": 40.7128, "longitude": -74.0060 },
    "compliance": "GREEN|YELLOW|RED|NoData",
    "lastScanDate": "2024-01-01T12:00:00.000Z"
  }
]
``` 