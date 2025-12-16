#!/usr/bin/env python3

import requests
import json
import sys
from datetime import datetime
import base64

class AgritAPITester:
    def __init__(self, base_url="https://agritech-hub-35.preview.emergentagent.com"):
        self.base_url = base_url
        self.device_id = f"test-device-{datetime.now().strftime('%H%M%S')}"
        self.tests_run = 0
        self.tests_passed = 0
        self.failed_tests = []
        self.session_id = f"test-session-{datetime.now().strftime('%H%M%S')}"

    def run_test(self, name, method, endpoint, expected_status, data=None, headers=None):
        """Run a single API test"""
        url = f"{self.base_url}/{endpoint}"
        test_headers = {'Content-Type': 'application/json'}
        if headers:
            test_headers.update(headers)

        self.tests_run += 1
        print(f"\n🔍 Testing {name}...")
        print(f"   URL: {url}")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=test_headers, timeout=30)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=test_headers, timeout=30)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=test_headers, timeout=30)
            elif method == 'DELETE':
                response = requests.delete(url, headers=test_headers, timeout=30)

            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                print(f"✅ Passed - Status: {response.status_code}")
                try:
                    return success, response.json()
                except:
                    return success, response.text
            else:
                print(f"❌ Failed - Expected {expected_status}, got {response.status_code}")
                print(f"   Response: {response.text[:200]}...")
                self.failed_tests.append({
                    "test": name,
                    "expected": expected_status,
                    "actual": response.status_code,
                    "response": response.text[:500]
                })
                try:
                    return False, response.json()
                except:
                    return False, response.text

        except Exception as e:
            print(f"❌ Failed - Error: {str(e)}")
            self.failed_tests.append({
                "test": name,
                "error": str(e)
            })
            return False, {}

    def test_health_check(self):
        """Test backend health endpoint"""
        return self.run_test("Backend Health Check", "GET", "api/", 200)

    def test_demo_seed(self):
        """Test demo seed endpoint"""
        headers = {"X-AGRIT-DEVICE-ID": self.device_id}
        return self.run_test("Demo Seed", "POST", "api/demo/seed", 200, headers=headers)

    def test_bootstrap(self):
        """Test bootstrap endpoint"""
        headers = {"X-AGRIT-DEVICE-ID": self.device_id}
        return self.run_test("Bootstrap", "GET", "api/bootstrap", 200, headers=headers)

    def test_weather_current(self):
        """Test weather endpoint"""
        headers = {"X-AGRIT-DEVICE-ID": self.device_id}
        return self.run_test("Weather Current", "GET", "api/weather/current?region=Toshkent", 200, headers=headers)

    def test_create_field_asset(self):
        """Test creating field asset and auto tasks"""
        headers = {"X-AGRIT-DEVICE-ID": self.device_id}
        
        # First get bootstrap to get farm_id
        success, boot_data = self.test_bootstrap()
        if not success or not boot_data.get('farms'):
            print("❌ Cannot test field creation - no farms available")
            return False, {}
            
        farm_id = boot_data['farms'][0]['id']
        
        field_data = {
            "farm_id": farm_id,
            "name": "Test Field",
            "size_ha": 2.5,
            "crop_type": "Pomidor",
            "soil_type": "Qumloq",
            "planting_date": "2025-01-15",
            "irrigation_type": "Tomchilatib"
        }
        
        success, response = self.run_test("Create Field Asset", "POST", "api/assets/field", 200, field_data, headers)
        
        if success:
            # Test that auto tasks were created
            task_success, tasks = self.run_test("Get Auto Tasks", "GET", f"api/tasks?farm_id={farm_id}", 200, headers=headers)
            if task_success and isinstance(tasks, list) and len(tasks) > 0:
                print(f"✅ Auto tasks created: {len(tasks)} tasks")
            else:
                print("⚠️  No auto tasks found after field creation")
                
        return success, response

    def test_market_flow(self):
        """Test market listings flow - farmer vs admin visibility"""
        headers = {"X-AGRIT-DEVICE-ID": self.device_id}
        
        # Create a market listing as farmer
        listing_data = {
            "category": "crops",
            "name": "Test Tomatoes",
            "price_uzs": 15000,
            "location": "Test Farm",
            "region": "Toshkent"
        }
        
        success, listing = self.run_test("Create Market Listing", "POST", "api/market/listings", 200, listing_data, headers)
        
        if not success:
            return False, {}
            
        listing_id = listing.get('id')
        
        # Test farmer cannot see pending listings
        farmer_success, farmer_listings = self.run_test("Farmer View Listings", "GET", "api/market/listings", 200, headers=headers)
        
        if farmer_success:
            pending_visible = any(l.get('id') == listing_id for l in farmer_listings if isinstance(farmer_listings, list))
            if not pending_visible:
                print("✅ Farmer correctly cannot see pending listing")
            else:
                print("❌ Farmer can see pending listing (should not)")
                
        # Test admin can see pending listings
        admin_headers = {**headers, "X-AGRIT-ROLE": "admin"}
        admin_success, admin_listings = self.run_test("Admin View Listings", "GET", "api/market/listings", 200, headers=admin_headers)
        
        if admin_success:
            pending_visible = any(l.get('id') == listing_id for l in admin_listings if isinstance(admin_listings, list))
            if pending_visible:
                print("✅ Admin can see pending listing")
            else:
                print("❌ Admin cannot see pending listing (should see)")
                
        # Test admin approval
        approve_success, _ = self.run_test("Admin Approve Listing", "POST", f"api/market/listings/{listing_id}/approve", 200, headers=admin_headers)
        
        if approve_success:
            # Now farmer should see approved listing
            farmer_success2, farmer_listings2 = self.run_test("Farmer View After Approval", "GET", "api/market/listings", 200, headers=headers)
            if farmer_success2:
                approved_visible = any(l.get('id') == listing_id for l in farmer_listings2 if isinstance(farmer_listings2, list))
                if approved_visible:
                    print("✅ Farmer can see approved listing")
                else:
                    print("❌ Farmer cannot see approved listing")
                    
        return success, listing

    def test_rentals_flow(self):
        """Test rentals flow similar to market"""
        headers = {"X-AGRIT-DEVICE-ID": self.device_id}
        
        rental_data = {
            "type": "machine",
            "ownership": "private", 
            "description": "Test Tractor Rental",
            "price_uzs": 50000,
            "availability": "Available weekdays",
            "region": "Toshkent"
        }
        
        success, rental = self.run_test("Create Rental Listing", "POST", "api/rentals/listings", 200, rental_data, headers)
        
        if not success:
            return False, {}
            
        rental_id = rental.get('id')
        
        # Test admin approval
        admin_headers = {**headers, "X-AGRIT-ROLE": "admin"}
        approve_success, _ = self.run_test("Admin Approve Rental", "POST", f"api/rentals/listings/{rental_id}/approve", 200, headers=admin_headers)
        
        return success, rental

    def test_community_features(self):
        """Test community features"""
        headers = {"X-AGRIT-DEVICE-ID": self.device_id}
        
        # Get community users
        users_success, users = self.run_test("Get Community Users", "GET", "api/community/users", 200, headers=headers)
        
        if not users_success or not isinstance(users, list) or len(users) == 0:
            print("⚠️  No community users found, skipping chat tests")
            return users_success, users
            
        # Create private chat
        contact_id = users[0]['id'] if users else "test-user-id"
        chat_data = {"contact_id": contact_id}
        chat_success, chat = self.run_test("Create Private Chat", "POST", "api/community/chats/private", 200, chat_data, headers)
        
        if not chat_success:
            return False, {}
            
        chat_id = chat.get('id')
        
        # Post message
        message_data = {
            "chat_id": chat_id,
            "type": "text",
            "text": "Test message from API test"
        }
        msg_success, message = self.run_test("Post Message", "POST", "api/community/messages", 200, message_data, headers)
        
        if not msg_success:
            return False, {}
            
        message_id = message.get('id')
        
        # Like message
        like_success, _ = self.run_test("Like Message", "POST", f"api/community/messages/{message_id}/like", 200, headers=headers)
        
        # Bookmark message  
        bookmark_success, _ = self.run_test("Bookmark Message", "POST", f"api/community/messages/{message_id}/bookmark", 200, headers=headers)
        
        # Admin delete message
        admin_headers = {**headers, "X-AGRIT-ROLE": "admin"}
        delete_success, _ = self.run_test("Admin Delete Message", "DELETE", f"api/community/messages/{message_id}", 200, headers=admin_headers)
        
        return chat_success, chat

    def test_ai_features(self):
        """Test AI features (may be slow)"""
        headers = {"X-AGRIT-DEVICE-ID": self.device_id}
        
        # Test AI chat
        chat_data = {
            "session_id": self.session_id,
            "text": "Pomidor ekishda qanday maslahat berasiz?"
        }
        
        print("⏳ Testing AI Chat (may take 10-30 seconds)...")
        chat_success, chat_response = self.run_test("AI Chat", "POST", "api/ai/chat", 200, chat_data, headers)
        
        if chat_success and chat_response.get('answer_text'):
            print(f"✅ AI Chat response received: {chat_response['answer_text'][:100]}...")
        
        # Test AI Photo (with small test image)
        test_image_b64 = "/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQH/2wBDAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQH/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAv/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwA/8A8A"
        
        photo_data = {
            "session_id": self.session_id,
            "image_base64": test_image_b64
        }
        
        print("⏳ Testing AI Photo Analysis (may take 10-30 seconds)...")
        photo_success, photo_response = self.run_test("AI Photo Analysis", "POST", "api/ai/photo", 200, photo_data, headers)
        
        if photo_success and photo_response.get('result'):
            print(f"✅ AI Photo analysis received: {photo_response['result']}")
            
        return chat_success and photo_success, {"chat": chat_response, "photo": photo_response}

def main():
    print("🚀 Starting AGRIT API Testing...")
    print("=" * 60)
    
    tester = AgritAPITester()
    
    # Core functionality tests
    print("\n📋 CORE API TESTS")
    print("-" * 30)
    
    # 1. Health check
    tester.test_health_check()
    
    # 2. Demo seed (idempotent)
    tester.test_demo_seed()
    
    # 3. Bootstrap
    tester.test_bootstrap()
    
    # 4. Weather
    tester.test_weather_current()
    
    # 5. Field asset creation + auto tasks
    tester.test_create_field_asset()
    
    print("\n🏪 MARKET & RENTALS TESTS")
    print("-" * 30)
    
    # 6. Market flow
    tester.test_market_flow()
    
    # 7. Rentals flow
    tester.test_rentals_flow()
    
    print("\n👥 COMMUNITY TESTS")
    print("-" * 30)
    
    # 8. Community features
    tester.test_community_features()
    
    print("\n🤖 AI INTEGRATION TESTS")
    print("-" * 30)
    
    # 9. AI features (may be slow)
    tester.test_ai_features()
    
    # Print summary
    print("\n" + "=" * 60)
    print("📊 TEST SUMMARY")
    print("=" * 60)
    print(f"Total tests: {tester.tests_run}")
    print(f"Passed: {tester.tests_passed}")
    print(f"Failed: {len(tester.failed_tests)}")
    print(f"Success rate: {(tester.tests_passed/tester.tests_run*100):.1f}%")
    
    if tester.failed_tests:
        print("\n❌ FAILED TESTS:")
        for i, failure in enumerate(tester.failed_tests, 1):
            print(f"{i}. {failure.get('test', 'Unknown')}")
            if 'error' in failure:
                print(f"   Error: {failure['error']}")
            else:
                print(f"   Expected: {failure.get('expected')}, Got: {failure.get('actual')}")
    
    return 0 if tester.tests_passed == tester.tests_run else 1

if __name__ == "__main__":
    sys.exit(main())