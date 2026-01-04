#!/bin/bash

echo "🚀 Setting up Next.js SQLite Example..."
echo ""

# Check if node_modules exists
if [ ! -d "node_modules" ]; then
  echo "📦 Installing dependencies..."
  npm install
  echo ""
else
  echo "✅ Dependencies already installed"
  echo ""
fi

# Generate Drizzle schema
echo "🔧 Generating database schema..."
npm run db:generate
echo ""

# Push schema to database
echo "📊 Creating database..."
npm run db:push
echo ""

# Seed database
echo "🌱 Seeding database with sample data..."
npm run db:seed
echo ""

echo "✅ Setup complete!"
echo ""
echo "To start the development server:"
echo "  npm run dev"
echo ""
echo "Then open http://localhost:3000 in your browser"

