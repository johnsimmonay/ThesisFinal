# LabelCheck

A full-stack mobile application that scans and analyzes nutritional labels on food products to help users make informed dietary choices.

## 🍎 Features

- **Mobile App**: React Native app for capturing food label images
- **OCR Processing**: Google Cloud Vision API for text extraction
- **Nutritional Analysis**: Automatic parsing of key nutritional values
- **Health Classification**: Three-tier system (GREEN/YELLOW/RED) based on nutritional thresholds
- **Real-time Results**: Instant feedback with visual indicators

## 📱 Supported Nutritional Components

- **Total Carbohydrates** (g)
- **Sodium** (mg)
- **Saturated Fat** (g)
- **Trans Fat** (g)

## 🎯 Health Classification System

### GREEN (Healthy)
- Sat Fat: ≤ 3g
- Trans Fat: 0g
- Total Carb: ≤ 10g
- Sodium: ≤ 120mg

### YELLOW (Moderate)
- Sat Fat: 3-5g
- Trans Fat: 0g
- Total Carb: 10-20g
- Sodium: 120-200mg

### RED (Unhealthy)
- Sat Fat: > 5g
- Trans Fat: > 0g
- Total Carb: > 20g
- Sodium: > 200mg

## 🏗️ Project Structure

```
LabelCheck-main/
├── LabelCheckMobile/          # React Native mobile app
│   ├── App.tsx               # Main app component
│   ├── ScanScreen.tsx        # Camera/scanning interface
│   └── package.json          # Mobile app dependencies
└── LabelCheckServer/         # Node.js backend server
    ├── index.js              # Main server file
    ├── categories.js         # Classification thresholds
    ├── classifySingle.js     # Individual nutrient classification
    └── package.json          # Server dependencies
```

## 🚀 Quick Start

### Prerequisites

- Node.js (>= 18)
- React Native development environment
- Android Studio (for Android development)
- Google Cloud Vision API key

### Backend Setup

1. Navigate to the server directory:
   ```bash
   cd LabelCheckServer
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Add your Google Cloud Vision API key:
   - Create a `gcv_key.json` file in the `LabelCheckServer` directory
   - Add your Google Cloud Vision API credentials

4. Start the server:
   ```bash
   npm start
   ```

The server will run on `http://localhost:3000`

### Mobile App Setup

1. Navigate to the mobile app directory:
   ```bash
   cd LabelCheckMobile
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. For Android development:
   ```bash
   npm run android
   ```

4. For iOS development:
   ```bash
   npm run ios
   ```

## 📸 Usage

1. **Open the app** on your mobile device
2. **Take a photo** or **select an image** of a food label
3. **Tap "Scan Label"** to analyze the nutritional information
4. **View results** with color-coded indicators (✅/❌)

## 🔧 Configuration

### Server Configuration

The server is configured to run on port 3000 by default. You can change this by setting the `PORT` environment variable.

### Mobile App Configuration

The mobile app is configured to connect to `http://192.168.1.2:3000` by default. Update the server URL in `ScanScreen.tsx` if needed.

## 🛠️ Development

### Adding New Nutritional Components

1. Update `categories.js` with new thresholds
2. Modify `classifySingle.js` to handle the new component
3. Update the OCR parsing logic in `index.js`
4. Update the mobile app UI in `ScanScreen.tsx`

### Testing

The project includes test images and ground truth data for validation:
- `ground_truth.csv`: Expected results for test images
- `evaluate_ocr.js`: OCR accuracy evaluation
- `evaluate_fields.js`: Field extraction accuracy evaluation

## 📄 License

This project is licensed under the ISC License.

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## 📞 Support

For issues and questions, please open an issue on GitHub.

---

**Note**: This project requires a Google Cloud Vision API key for OCR functionality. Make sure to keep your API key secure and never commit it to version control. 