# IAS 16 PPE Platform - Firebase Deploy Script
# Run this as: powershell -ExecutionPolicy Bypass -File deploy.ps1

$env:PATH += ";C:\Program Files\nodejs;C:\Users\SAH\AppData\Roaming\npm"

Write-Host "================================================" -ForegroundColor Cyan
Write-Host "  IAS 16 PPE Platform - Firebase Deployment" -ForegroundColor Cyan
Write-Host "================================================" -ForegroundColor Cyan
Write-Host ""

# Step 1 - Login
Write-Host "STEP 1: Logging into Firebase..." -ForegroundColor Yellow
Write-Host "Sign in with: coreknowledgedigital@gmail.com" -ForegroundColor Green
firebase login

# Step 2 - Create/select project
Write-Host ""
Write-Host "STEP 2: Creating Firebase project..." -ForegroundColor Yellow
Write-Host "Project ID will be: ias16-ppe-platform" -ForegroundColor Green
firebase projects:create ias16-ppe-platform --display-name "IAS16 PPE Platform"

# Step 3 - Set project
Write-Host ""
Write-Host "STEP 3: Setting active project..." -ForegroundColor Yellow
firebase use ias16-ppe-platform

# Step 4 - Enable Firestore
Write-Host ""
Write-Host "STEP 4: Initializing Firestore..." -ForegroundColor Yellow
firebase firestore:databases:create --location=us-central

# Step 5 - Deploy everything
Write-Host ""
Write-Host "STEP 5: Deploying to Firebase..." -ForegroundColor Yellow
firebase deploy

# Step 6 - Add custom domain
Write-Host ""
Write-Host "STEP 6: Adding custom domain..." -ForegroundColor Yellow
Write-Host "Adding: IAS16.coreknowledge.digital" -ForegroundColor Green
firebase hosting:sites:create ias16-coreknowledge
firebase target:apply hosting ias16-coreknowledge ias16-coreknowledge
firebase hosting:channel:deploy live --site ias16-coreknowledge

Write-Host ""
Write-Host "================================================" -ForegroundColor Green
Write-Host "  DEPLOYMENT COMPLETE!" -ForegroundColor Green
Write-Host "================================================" -ForegroundColor Green
Write-Host ""
Write-Host "Your app is live. Now add this DNS record in your domain registrar:"
Write-Host ""
Write-Host "  Type:  CNAME"
Write-Host "  Name:  IAS16"
Write-Host "  Value: ias16-ppe-platform.web.app"
Write-Host ""
firebase hosting:sites:list

Read-Host "Press Enter to exit"
