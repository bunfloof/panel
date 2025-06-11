#!/bin/bash

# Get current timestamp
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")

# Generate 4 random characters
RANDOM_CHARS=$(tr -dc 'a-zA-Z0-9' < /dev/urandom | head -c 4)

# Create filename
FILENAME="output-furweb-panel-${TIMESTAMP}-${RANDOM_CHARS}.zip"

# Source directory to zip
SOURCE_DIR="/home/bun3/panel/.next/standalone"

# Create zip file including all files, hidden files, and folders from the standalone directory
# -r: recursive
# The zip will be created in the current directory (panel directory)
cd /home/bun3/panel/
zip -r "$FILENAME" "$SOURCE_DIR"

echo "Backup created: $FILENAME"
echo "Source directory: $SOURCE_DIR"
echo "File size: $(du -h "$FILENAME" | cut -f1)"