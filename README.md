
# Aljumahtz Mobiles Store - Deployment Guide

## Deploying to Vercel

1. **Push to GitHub**: Push your current code to a GitHub repository.
2. **Import Project**: Go to [Vercel](https://vercel.com), click "Add New" -> "Project", and select your repository.
3. **Environment Variables**: In the "Environment Variables" section during setup, add the following:
   - `API_KEY`: Your Google Gemini API Key (required for AI features).
   - `API_BASE_URL`: The URL of your live PHP backend (e.g., `https://your-api-domain.com/api.php`).
4. **Deploy**: Click "Deploy". Vercel will automatically detect the settings.

## Important Notes
- **HTTPS Required**: Vercel serves via HTTPS. Your `API_BASE_URL` must also use HTTPS to avoid Mixed Content errors.
- **CORS**: Your PHP backend must allow requests from your Vercel domain. Add these headers to your `api.php`:
  ```php
  header("Access-Control-Allow-Origin: *");
  header("Access-Control-Allow-Methods: GET, POST, OPTIONS");
  header("Access-Control-Allow-Headers: Content-Type");
  ```
