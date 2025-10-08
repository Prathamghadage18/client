# Sensor UI

A modern React-based user interface for visualizing and interacting with hierarchical sensor data in a tree structure. Built with Vite for fast development and optimized performance.

## Features

- **Interactive Tree Visualization**: Display sensor hierarchies with expandable/collapsible nodes
- **Advanced Layout Algorithm**: Depth-aware spacing and compression for optimal visualization of deep trees
- **Search Functionality**: Filter and highlight nodes based on name, description, or value
- **Focus Mode**: Isolate and expand specific subtrees for detailed inspection
- **Responsive Design**: Built with Tailwind CSS for modern, responsive UI
- **Real-time Navigation**: Breadcrumb navigation and smooth scrolling
- **Mock Data Integration**: Includes utilities for generating and managing sensor data

## Tech Stack

- **Frontend**: React 19 with Vite
- **Styling**: Tailwind CSS, Bootstrap 5, FontAwesome icons
- **Build Tool**: Vite with React Compiler enabled
- **Linting**: ESLint with React-specific rules

## Installation

1. Clone the repository:
   ```bash
   git clone <repository-url>
   cd sensor-ui
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Start the development server:
   ```bash
   npm run dev
   ```

4. Open your browser to `http://localhost:5173` (or the port shown in the terminal)

## Available Scripts

- `npm run dev` - Start the development server with hot reload
- `npm run build` - Build the project for production
- `npm run preview` - Preview the production build locally
- `npm run lint` - Run ESLint to check for code issues

## Project Structure

```
src/
├── components/
│   ├── Sidebar.jsx          # Navigation and control panel
│   ├── TreeCanvas.jsx       # Main tree visualization canvas
│   └── TreeNode.jsx         # Individual node component
├── utils/
│   ├── data.js              # Mock data generation utilities
│   └── layout.js            # Tree layout and positioning algorithms
├── assets/                  # Static assets (icons, images)
├── App.jsx                  # Main application component
└── main.jsx                 # Application entry point
```

## Key Components

### TreeCanvas
The core visualization component that renders the sensor tree with:
- Dynamic layout calculation based on node depth and expansion state
- SVG-based connectors between parent and child nodes
- Special handling for deep-level nodes (9th level and beyond)
- Smooth scrolling and focus management

### Sidebar
Provides navigation controls including:
- Search input for filtering nodes
- Expansion state management
- Active node highlighting

### TreeNode
Individual sensor node component with:
- Expand/collapse functionality
- Focus/spread mode toggle
- Visual indicators for different node states

## Data Structure

The application expects sensor data in a hierarchical format:

```javascript
{
  "nodeId": {
    id: "nodeId",
    name: "Sensor Name",
    description: "Sensor description",
    value: "Current value",
    children: {
      "childId": { /* child node */ }
    }
  }
}
```

## Development Notes

- The React Compiler is enabled for improved performance
- Uses depth-aware layout algorithms to handle large, deep tree structures
- Implements custom scrolling and positioning for optimal UX
- Includes mutation observers for responsive connector updates

## Contributing

1. Follow the existing code style and component patterns
2. Ensure new features include appropriate tests
3. Update this README for any new features or changes

## License

[Add your license information here]
