module.exports = {
  extends: [
    'react-app',
    'react-app/jest'
  ],
  rules: {
    // keep default rules; custom rules can be added here if needed
    'react-hooks/exhaustive-deps': 'off'
  }
};