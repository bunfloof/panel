#!/bin/bash

# Color codes for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Load configuration from .env file
if [ -f ".env" ]; then
    echo -e "${BLUE}Loading configuration from .env file...${NC}"
    export $(cat .env | grep -v '^#' | xargs)
else
    echo -e "${RED}Error: .env file not found!${NC}"
    echo "Please create a .env file with the following variables:"
    echo "PTERODACTYL_API_KEY=ptlc_YOUR_API_KEY"
    echo "PTERODACTYL_SERVER_ID=your_server_id"
    echo "PTERODACTYL_PANEL_URL=https://panel.foxomy.com"
    exit 1
fi

# Verify required environment variables are set
if [ -z "$PTERODACTYL_API_KEY" ] || [ -z "$PTERODACTYL_SERVER_ID" ] || [ -z "$PTERODACTYL_PANEL_URL" ]; then
    echo -e "${RED}Error: Missing required environment variables in .env file${NC}"
    echo "Please ensure your .env file contains:"
    echo "PTERODACTYL_API_KEY=ptlc_YOUR_API_KEY"
    echo "PTERODACTYL_SERVER_ID=your_server_id"
    echo "PTERODACTYL_PANEL_URL=https://panel.foxomy.com"
    exit 1
fi

# Get current timestamp
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
# Generate 4 random characters
RANDOM_CHARS=$(tr -dc 'a-zA-Z0-9' < /dev/urandom | head -c 4)
# Create filename
FILENAME="output-furweb-panel-${TIMESTAMP}-${RANDOM_CHARS}.zip"
# Source directory to zip
SOURCE_DIR="/home/bun3/panel/.next/standalone"

echo -e "${GREEN}Starting build and export process...${NC}"
echo -e "${BLUE}Server ID: ${PTERODACTYL_SERVER_ID}${NC}"
echo -e "${BLUE}Panel URL: ${PTERODACTYL_PANEL_URL}${NC}"

# Build the project
cd /home/bun3/panel/
echo -e "${YELLOW}Running pnpm build...${NC}"
pnpm run build

if [ $? -ne 0 ]; then
    echo -e "${RED}Build failed! Exiting...${NC}"
    exit 1
fi

# Copy public and static files to standalone directory
echo -e "${YELLOW}Copying public and static files...${NC}"
cp -r public .next/standalone/ && cp -r .next/static .next/standalone/.next/

# Modify server.js before zipping
SERVER_JS_FILE="$SOURCE_DIR/server.js"
if [ -f "$SERVER_JS_FILE" ]; then
    echo -e "${YELLOW}Modifying server.js configuration...${NC}"
    
    # Create a backup of the original server.js
    cp "$SERVER_JS_FILE" "${SERVER_JS_FILE}.bak"
    
    # Method 1: Using more flexible sed patterns that handle variations in spacing
    # Replace the currentPort line
    sed -i "s/const currentPort = parseInt(process\.env\.PORT, 10) || 3000/const currentPort = 25635/g" "$SERVER_JS_FILE"
    
    # Replace the hostname line - handle both single and double quotes
    sed -i "s/const hostname = process\.env\.HOSTNAME || ['\"]0\.0\.0\.0['\"]/const hostname = '0.0.0.0'/g" "$SERVER_JS_FILE"
    
    # Method 2: If the above doesn't work, try a more aggressive pattern matching
    # This matches any line containing currentPort and parseInt
    sed -i "/const currentPort.*parseInt.*PORT/c\const currentPort = 25635" "$SERVER_JS_FILE"
    
    # This matches any line containing hostname and HOSTNAME
    sed -i "/const hostname.*HOSTNAME/c\const hostname = '0.0.0.0'" "$SERVER_JS_FILE"
    
    # Verify the changes were made
    if grep -q "const currentPort = 25635" "$SERVER_JS_FILE"; then
        echo -e "${GREEN}✓ currentPort successfully set to 25635${NC}"
    else
        echo -e "${RED}⚠ Warning: currentPort might not have been updated${NC}"
        echo "Attempting alternative replacement method..."
        
        # Alternative method using perl for more complex regex
        perl -i -pe "s/const\s+currentPort\s*=.*$/const currentPort = 25635/g" "$SERVER_JS_FILE"
    fi
    
    if grep -q "const hostname = '0.0.0.0'" "$SERVER_JS_FILE"; then
        echo -e "${GREEN}✓ hostname successfully set to '0.0.0.0'${NC}"
    else
        echo -e "${RED}⚠ Warning: hostname might not have been updated${NC}"
        echo "Attempting alternative replacement method..."
        
        # Alternative method using perl
        perl -i -pe "s/const\s+hostname\s*=.*$/const hostname = '0.0.0.0'/g" "$SERVER_JS_FILE"
    fi
    
    echo -e "${GREEN}server.js modification complete${NC}"
else
    echo -e "${RED}Warning: server.js not found at $SERVER_JS_FILE${NC}"
fi

# Create zip file including all files, hidden files, and folders from the standalone directory
echo -e "${YELLOW}Creating zip file...${NC}"
cd "$SOURCE_DIR"
zip -r "/home/bun3/panel/$FILENAME" .

if [ $? -ne 0 ]; then
    echo -e "${RED}Zip creation failed! Exiting...${NC}"
    exit 1
fi

# Change back to panel directory for upload
cd /home/bun3/panel/

echo -e "${GREEN}Backup created: $FILENAME${NC}"
echo "Source directory: $SOURCE_DIR"
echo "File size: $(du -h "$FILENAME" | cut -f1)"

# Upload to Pterodactyl server
echo -e "${YELLOW}Uploading to Pterodactyl server...${NC}"

# Step 1: Get signed upload URL
echo "Getting signed upload URL..."
SIGNED_URL_RESPONSE=$(curl -s \
    -H "Authorization: Bearer ${PTERODACTYL_API_KEY}" \
    -H "Accept: Application/vnd.pterodactyl.v1+json" \
    "${PTERODACTYL_PANEL_URL}/api/client/servers/${PTERODACTYL_SERVER_ID}/files/upload?directory=%2F")

# Check if we got a valid response
if echo "$SIGNED_URL_RESPONSE" | grep -q "attributes"; then
    SIGNED_URL=$(echo "$SIGNED_URL_RESPONSE" | jq -r '.attributes.url')
    
    if [ -z "$SIGNED_URL" ] || [ "$SIGNED_URL" = "null" ]; then
        echo -e "${RED}Failed to get signed URL. Response: $SIGNED_URL_RESPONSE${NC}"
        exit 1
    fi
    
    echo -e "${GREEN}Got signed URL successfully${NC}"
    
    # Step 2: Upload file to signed URL
    echo "Uploading file: $FILENAME"
    UPLOAD_RESPONSE=$(curl -s -w "\nHTTP_STATUS:%{http_code}" -X POST "$SIGNED_URL" \
        -F "files=@${FILENAME}" \
        -F "directory=/")
    
    HTTP_STATUS=$(echo "$UPLOAD_RESPONSE" | grep "HTTP_STATUS" | cut -d: -f2)
    
    if [ "$HTTP_STATUS" = "204" ] || [ "$HTTP_STATUS" = "200" ]; then
        echo -e "${GREEN}✓ File uploaded successfully to Pterodactyl server!${NC}"
        echo -e "${GREEN}File: $FILENAME has been uploaded to the root directory${NC}"
        
        # Step 3: Decompress the uploaded file
        echo -e "${YELLOW}Decompressing uploaded file on server...${NC}"
        
        DECOMPRESS_RESPONSE=$(curl -s -w "\nHTTP_STATUS:%{http_code}" -X POST \
            "${PTERODACTYL_PANEL_URL}/api/client/servers/${PTERODACTYL_SERVER_ID}/files/decompress" \
            -H "Authorization: Bearer ${PTERODACTYL_API_KEY}" \
            -H "Accept: Application/vnd.pterodactyl.v1+json" \
            -H "Content-Type: application/json" \
            -d "{
                \"root\": \"/\",
                \"file\": \"${FILENAME}\"
            }")
        
        DECOMPRESS_STATUS=$(echo "$DECOMPRESS_RESPONSE" | grep "HTTP_STATUS" | cut -d: -f2)
        
        if [ "$DECOMPRESS_STATUS" = "204" ] || [ "$DECOMPRESS_STATUS" = "200" ]; then
            echo -e "${GREEN}✓ File decompressed successfully on server!${NC}"
            
            # Step 4: Delete the zip file on the server after decompression
            echo -e "${YELLOW}Cleaning up zip file on server...${NC}"
            DELETE_RESPONSE=$(curl -s -w "\nHTTP_STATUS:%{http_code}" -X POST \
                "${PTERODACTYL_PANEL_URL}/api/client/servers/${PTERODACTYL_SERVER_ID}/files/delete" \
                -H "Authorization: Bearer ${PTERODACTYL_API_KEY}" \
                -H "Accept: Application/vnd.pterodactyl.v1+json" \
                -H "Content-Type: application/json" \
                -d "{
                    \"root\": \"/\",
                    \"files\": [\"${FILENAME}\"]
                }")
            
            DELETE_STATUS=$(echo "$DELETE_RESPONSE" | grep "HTTP_STATUS" | cut -d: -f2)
            if [ "$DELETE_STATUS" = "204" ] || [ "$DELETE_STATUS" = "200" ]; then
                echo -e "${GREEN}✓ Zip file deleted from server${NC}"
            else
                echo -e "${YELLOW}⚠ Could not delete zip file from server (status: $DELETE_STATUS)${NC}"
            fi
            
            # Step 5: Restart the server
            echo -e "${YELLOW}Restarting server...${NC}"
            
            RESTART_RESPONSE=$(curl -s -w "\nHTTP_STATUS:%{http_code}" -X POST \
                "${PTERODACTYL_PANEL_URL}/api/client/servers/${PTERODACTYL_SERVER_ID}/power" \
                -H "Authorization: Bearer ${PTERODACTYL_API_KEY}" \
                -H "Accept: Application/vnd.pterodactyl.v1+json" \
                -H "Content-Type: application/json" \
                -d '{
                    "signal": "restart"
                }')
            
            RESTART_STATUS=$(echo "$RESTART_RESPONSE" | grep "HTTP_STATUS" | cut -d: -f2)
            
            if [ "$RESTART_STATUS" = "204" ] || [ "$RESTART_STATUS" = "200" ]; then
                echo -e "${GREEN}✓ Server restart initiated successfully!${NC}"
                echo -e "${GREEN}The server is now restarting with the new deployment.${NC}"
                
                # Send Discord webhook notification
                echo -e "${YELLOW}Sending Discord notification...${NC}"
                DISCORD_WEBHOOK_URL="https://discord.com/api/webhooks/1382572846399754241/eM3vAPvGe35dXZN1yncO5vfpQ8DPlEH7rEsDVQGEvtyYU89QK6KjLKlPNAOlK_vjdGDL"
                DISCORD_PAYLOAD='{
  "embeds": [
    {
      "title": "deployment succeeded",
      "color": 5814783,
      "fields": [],
      "url": "https://panel.foxomy.com/app "
    }
  ],
  "components": [],
  "username": "Cozmo",
  "avatar_url": "https://cdn.discordapp.com/avatars/444287158908485632/cfa445888a8c333988c742186bcd8733.jpeg?size=2048"
}'
                
                DISCORD_RESPONSE=$(curl -s -w "\nHTTP_STATUS:%{http_code}" -X POST "$DISCORD_WEBHOOK_URL" \
                    -H "Content-Type: application/json" \
                    -d "$DISCORD_PAYLOAD")
                
                DISCORD_STATUS=$(echo "$DISCORD_RESPONSE" | grep "HTTP_STATUS" | cut -d: -f2)
                
                if [ "$DISCORD_STATUS" = "204" ] || [ "$DISCORD_STATUS" = "200" ]; then
                    echo -e "${GREEN}✓ Discord notification sent successfully!${NC}"
                else
                    echo -e "${YELLOW}⚠ Discord notification failed (status: $DISCORD_STATUS)${NC}"
                fi
            else
                echo -e "${RED}Failed to restart server (HTTP status: $RESTART_STATUS)${NC}"
                echo "You may need to restart the server manually."
                echo "Response: $RESTART_RESPONSE"
            fi
            
        else
            echo -e "${RED}Failed to decompress file (HTTP status: $DECOMPRESS_STATUS)${NC}"
            echo "Response: $DECOMPRESS_RESPONSE"
            echo "You may need to decompress the file manually on the server."
        fi
        
        # Optional: Clean up local zip file after successful upload
        read -p "Do you want to delete the local zip file? (y/n): " -n 1 -r
        echo
        if [[ $REPLY =~ ^[Yy]$ ]]; then
            rm "$FILENAME"
            echo -e "${YELLOW}Local zip file deleted${NC}"
        fi
    else
        echo -e "${RED}Upload failed with HTTP status: $HTTP_STATUS${NC}"
        echo "Response: $UPLOAD_RESPONSE"
        exit 1
    fi
else
    echo -e "${RED}Failed to get signed upload URL. API Response:${NC}"
    echo "$SIGNED_URL_RESPONSE"
    exit 1
fi

# Restore original server.js if backup exists (optional - remove if you want to keep modified version)
if [ -f "${SERVER_JS_FILE}.bak" ]; then
    mv "${SERVER_JS_FILE}.bak" "$SERVER_JS_FILE"
    echo -e "${YELLOW}Original server.js restored from backup${NC}"
fi

echo -e "${GREEN}════════════════════════════════════════════${NC}"
echo -e "${GREEN}✓ Export and deployment completed successfully!${NC}"
echo -e "${GREEN}════════════════════════════════════════════${NC}"
echo -e "${BLUE}Summary:${NC}"
echo -e "  • Built and packaged: ${FILENAME}"
echo -e "  • Uploaded to server: ${PTERODACTYL_SERVER_ID}"
echo -e "  • Decompressed files on server"
echo -e "  • Server restarted with new deployment"
echo -e "${GREEN}════════════════════════════════════════════${NC}"