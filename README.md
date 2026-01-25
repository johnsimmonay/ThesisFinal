# LabelCheck — AI-Powered Food Label Compliance Scanner

LabelCheck is an **AI-powered mobile application** that uses **Optical Character Recognition (OCR)** and automated decision logic to analyze food nutrition labels and classify their health compliance in real time.

The project demonstrates an **end-to-end AI pipeline**, from image input to structured nutritional analysis and classification, integrated into a production-style mobile application.

---

## 🧠 AI / ML System Overview

**Input**
- Image of a food nutrition label captured via mobile camera

**Processing Pipeline**
1. **OCR-based text extraction** using Google Cloud Vision API  
2. **Text preprocessing & normalization** of nutritional values  
3. **Automated classification logic** based on nutritional thresholds  
4. **Health risk assessment** mapped to categorical outputs

**Output**
- Health classification: **GREEN / YELLOW / RED**  
- Extracted nutritional values  
- Visual indicators for compliance status

---

## 🔍 AI Techniques Used

- **Computer Vision**: OCR for text extraction from real-world label images  
- **Information Extraction**: Parsing structured nutritional data from raw OCR output  
- **Rule-based Decision System**: Nutritional classification based on domain thresholds  
- **Pipeline Integration**: Mobile → Backend → AI processing → User feedback

> _Note: The architecture supports future integration of ML models for adaptive classification._

---

## 📊 Supported Nutritional Components

- **Total Carbohydrates (g)**  
- **Sodium (mg)**  
- **Saturated Fat (g)**  
- **Trans Fat (g)**

---

## 🎯 Health Classification Logic

### GREEN (Healthy)
- Saturated Fat ≤ 3g  
- Trans Fat = 0g  
- Total Carbohydrates ≤ 10g  
- Sodium ≤ 120mg

### YELLOW (Moderate)
- Saturated Fat: 3–5g  
- Trans Fat = 0g  
- Total Carbohydrates: 10–20g  
- Sodium: 120–200mg

### RED (Unhealthy)
- Saturated Fat > 5g  
- Trans Fat > 0g  
- Total Carbohydrates > 20g  
- Sodium > 200mg

---

## 🧪 Evaluation & Results

- Successfully extracts nutritional information from real-world food label images  
- Demonstrates a reliable end-to-end OCR → parsing → classification pipeline  
- Includes evaluation scripts and ground truth data for OCR and field extraction validation

**Evaluation tools**
- `evaluate_ocr.js` — OCR accuracy assessment  
- `evaluate_fields.js` — field extraction accuracy  
- `ground_truth.csv` — labeled test data

---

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

---

## 📱 Mobile Application

- Built with **React Native**  
- Captures food label images and uploads to backend  
- Displays classification results with color-coded indicators

---

## 🚀 Quick Start

### Prerequisites

- Node.js (>= 18)
- React Native development environment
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