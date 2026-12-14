from django.core.management.base import BaseCommand
from django.db import transaction

from apps.activities.models import Activity, Package, Restaurant
from apps.destinations.models import Destination, TouristPlace
from apps.hotels.models import Hotel, HotelRoomType
from apps.vehicles.models import Vehicle


class Command(BaseCommand):
    help = "Populate all 7 Master Data modules with rich Tamil Nadu and Kerala travel data."

    @transaction.atomic
    def handle(self, *args, **options):
        # 1. DESTINATIONS (Tamil Nadu & Kerala)
        destinations_data = [
            ("Ooty", "Tamil Nadu", "India", "Queen of Hill Stations with botanical gardens, Nilgiri Mountain Railway, and misty lakes."),
            ("Kodaikanal", "Tamil Nadu", "India", "Princess of Hill Stations known for star-shaped lakes, pine forests, and Coaker's Walk."),
            ("Valparai", "Tamil Nadu", "India", "Misty tea estates, dams, and scenic hairpin bends in the Anamalai Hills."),
            ("Yercaud", "Tamil Nadu", "India", "Serene Eastern Ghats hill station surrounded by coffee plantations and orange groves."),
            ("Madurai", "Tamil Nadu", "India", "Cultural capital of Tamil Nadu, home to the iconic Meenakshi Amman Temple."),
            ("Rameshwaram", "Tamil Nadu", "India", "Sacred island town connected by Pamban Bridge, famous for Ramanathaswamy Temple and Dhanushkodi."),
            ("Kanyakumari", "Tamil Nadu", "India", "Southernmost tip of India where three seas meet, famous for sunrise/sunset and Vivekananda Rock."),
            ("Mahabalipuram", "Tamil Nadu", "India", "UNESCO World Heritage coastal town with ancient rock-cut Shore Temple and Pancha Rathas."),
            ("Coonoor", "Tamil Nadu", "India", "Quiet Nilgiri hill town famous for Sim's Park, tea estates, and Dolphin's Nose."),
            ("Munnar", "Kerala", "India", "Rolling tea plantations, misty valleys, and cool Western Ghats peaks."),
            ("Alleppey", "Kerala", "India", "Venice of the East — serene Kerala backwaters, traditional houseboats, and beaches."),
            ("Thekkady", "Kerala", "India", "Home to Periyar Wildlife Sanctuary, spice plantations, and tranquil lake boating."),
            ("Wayanad", "Kerala", "India", "Lush green mountains, waterfalls, Edakkal Caves, and wildlife sanctuaries in North Kerala."),
            ("Kochi", "Kerala", "India", "Historic port city blending Fort Kochi colonial charm, Chinese fishing nets, and modern backwaters."),
            ("Varkala", "Kerala", "India", "Dramatic red laterite cliffs overlooking the Arabian Sea, golden beaches, and cliffside cafes."),
            ("Kovalam", "Kerala", "India", "Crescent-shaped palm-fringed beaches and iconic Vizhinjam Lighthouse."),
            ("Athirappilly", "Kerala", "India", "Home to the majestic Athirappilly Waterfalls surrounded by lush Sholayar rainforest."),
            ("Kumarakom", "Kerala", "India", "Peaceful Vembanad Lake backwater village with bird sanctuary and luxury resorts."),
        ]

        dest_map = {}
        for name, state, country, desc in destinations_data:
            d, _ = Destination.objects.get_or_create(
                name=name,
                state=state,
                country=country,
                defaults={"description": desc, "is_active": True},
            )
            dest_map[name] = d

        # 2. TOURIST PLACES
        places_data = [
            ("Ooty", "Ooty Botanical Garden", "Vannarapettai, Ooty", "1.5 Hours", "7:00 AM - 6:30 PM", "55-acre terraced garden with rare flora and fossilized tree."),
            ("Ooty", "Ooty Lake & Boat House", "Ooty Town", "1.5 Hours", "9:00 AM - 6:00 PM", "Scenic artificial lake offering pedal, row, and motor boating."),
            ("Ooty", "Doddabetta Peak", "Ooty - Kotagiri Road", "1 Hour", "7:00 AM - 6:00 PM", "Highest peak in the Nilgiris with panoramic valley views."),
            ("Ooty", "Pykara Waterfalls & Lake", "Ooty - Mysore Road", "2 Hours", "8:30 AM - 5:30 PM", "Picturesque waterfalls and tranquil speed-boating lake."),
            ("Coonoor", "Sim's Park", "Coonoor", "1 Hour", "7:00 AM - 6:30 PM", "Well-maintained botanical park with rare trees and rose garden."),
            ("Coonoor", "Dolphin's Nose Viewpoint", "Coonoor", "1 Hour", "7:00 AM - 6:00 PM", "Dramatic cliff viewpoint overlooking Catherine Falls."),
            ("Kodaikanal", "Kodaikanal Lake", "Kodaikanal Centre", "1.5 Hours", "6:00 AM - 6:00 PM", "Iconic star-shaped man-made lake with boating and cycling."),
            ("Kodaikanal", "Coaker's Walk", "Near Kodai Lake", "45 Mins", "7:00 AM - 7:00 PM", "1-km paved cliffside walkway with sweeping valley views."),
            ("Kodaikanal", "Pillar Rocks & Pine Forest", "Kodaikanal", "1.5 Hours", "9:00 AM - 4:30 PM", "Three giant vertical granite boulders and misty pine woods."),
            ("Kodaikanal", "Guna Caves (Devil's Kitchen)", "Kodaikanal", "45 Mins", "9:00 AM - 4:30 PM", "Deep natural rock caverns amidst shola forest."),
            ("Yercaud", "Yercaud Lake & Emerald Park", "Yercaud", "1 Hour", "9:00 AM - 5:30 PM", "Misty hill lake surrounded by gardens and wooded slopes."),
            ("Yercaud", "Lady's Seat Viewpoint", "Yercaud", "45 Mins", "6:00 AM - 6:00 PM", "Cliffside viewpoint overlooking the winding Salem ghat road."),
            ("Madurai", "Meenakshi Amman Temple", "Madurai Heart", "2.5 Hours", "5:00 AM - 9:30 PM", "Historic Dravidian temple with towering sculpted gopurams."),
            ("Madurai", "Thirumalai Nayakkar Mahal", "Madurai", "1 Hour", "9:00 AM - 5:00 PM", "17th-century Indo-Saracenic palace with massive pillars."),
            ("Rameshwaram", "Ramanathaswamy Temple", "Rameshwaram", "2 Hours", "5:00 AM - 9:00 PM", "Famous for the longest temple corridor in the world and 22 holy theerthams."),
            ("Rameshwaram", "Dhanushkodi Beach & Ghost Town", "Dhanushkodi", "2 Hours", "6:00 AM - 5:30 PM", "Scenic land's end where Bay of Bengal meets Indian Ocean."),
            ("Kanyakumari", "Vivekananda Rock Memorial", "Kanyakumari Sea", "2 Hours", "8:00 AM - 4:00 PM", "Ferry ride to the iconic rock monument at India's southern tip."),
            ("Kanyakumari", "Thiruvalluvar Statue & Triveni Sangam", "Kanyakumari", "1 Hour", "8:00 AM - 4:00 PM", "133-foot stone statue and confluence of three oceans."),
            ("Mahabalipuram", "Shore Temple & Pancha Rathas", "Mahabalipuram", "2 Hours", "6:00 AM - 6:00 PM", "7th-century Pallava granite monuments beside the sea."),
            ("Munnar", "Eravikulam National Park", "Rajamalai, Munnar", "2.5 Hours", "7:30 AM - 4:00 PM", "Home to the endangered Nilgiri Tahr and rolling shola grasslands."),
            ("Munnar", "Top Station Viewpoint", "Munnar - Bodinayakanur Rd", "1.5 Hours", "6:00 AM - 6:00 PM", "Highest point in Munnar with breathtaking cloud-level views."),
            ("Thekkady", "Periyar Lake Boat Safari", "Periyar Tiger Reserve", "2 Hours", "7:30 AM - 3:30 PM", "Wildlife spotting cruise across Periyar Lake."),
            ("Thekkady", "Spice Plantation Tour", "Kumily, Thekkady", "1.5 Hours", "8:00 AM - 6:00 PM", "Guided walk through cardamom, pepper, vanilla, and cinnamon estates."),
            ("Wayanad", "Edakkal Caves", "Ambalavayal, Wayanad", "2 Hours", "9:00 AM - 4:00 PM", "Prehistoric rock shelter with Neolithic carvings."),
            ("Wayanad", "Banasura Sagar Dam", "Padinjarathara, Wayanad", "1.5 Hours", "9:00 AM - 5:00 PM", "India's largest earthen dam surrounded by misty hills."),
            ("Wayanad", "Soochipara Waterfalls", "Vellarimala, Wayanad", "2 Hours", "9:00 AM - 5:00 PM", "Three-tiered waterfall amidst dense evergreen forest."),
            ("Kochi", "Fort Kochi & Chinese Fishing Nets", "Fort Kochi", "2 Hours", "6:00 AM - 7:00 PM", "Iconic cantilevered fishing nets, Jew Town, and colonial streets."),
            ("Varkala", "Varkala Cliff & Papanasam Beach", "Varkala", "2.5 Hours", "Open 24 Hours", "Red laterite cliffside promenade overlooking golden Arabian Sea sands."),
            ("Kovalam", "Lighthouse Beach", "Kovalam", "2 Hours", "Open 24 Hours", "Crescent beach with the red-and-white Vizhinjam Lighthouse."),
            ("Kumarakom", "Kumarakom Bird Sanctuary", "Kumarakom", "1.5 Hours", "6:00 AM - 6:00 PM", "Lush lakeside sanctuary along Vembanad Lake."),
        ]

        for dest_name, pname, loc, dur, hrs, desc in places_data:
            TouristPlace.objects.get_or_create(
                destination=dest_map[dest_name],
                name=pname,
                defaults={
                    "location": loc,
                    "approximate_duration": dur,
                    "opening_hours": hrs,
                    "description": desc,
                    "is_active": True,
                },
            )

        # 3. HOTELS
        hotels_data = [
            ("Ooty", "Sterling Ooty Elk Hill", "Ramakrishna Mutt Road, Ooty", ["Wi-Fi", "Restaurant", "Valley View", "Bonfire"], "Luxury hill resort overlooking Ooty valley.", "Premier Valley Room", "2 Sharing Basis", 6200, "Breakfast"),
            ("Ooty", "Savoy - IHCL SeleQtions", "Sylks Road, Ooty", ["Heritage Cottages", "Spa", "Garden", "Wi-Fi"], "Classic colonial heritage property in Ooty.", "Superior Cottage", "2 Sharing Basis", 9800, "Breakfast"),
            ("Kodaikanal", "The Carlton Kodaikanal", "Lake Road, Kodaikanal", ["Lake View", "Spa", "Shikara Ride", "Gym"], "5-star lakeside luxury resort.", "Deluxe Lake View", "2 Sharing Basis", 10500, "Breakfast"),
            ("Kodaikanal", "Sterling Kodai Lake", "Gymkhana Road, Kodaikanal", ["Wi-Fi", "Restaurant", "Kids Play Area", "Parking"], "Scenic lakeside family resort.", "Classic Room", "2 Sharing Basis", 5400, "Breakfast"),
            ("Madurai", "Heritage Madurai", "Melakkal Main Road, Madurai", ["Swimming Pool", "Ayurveda Spa", "Wi-Fi", "Restaurant"], "Bungalow-style luxury retreat near Meenakshi Temple.", "Deluxe Villa", "2 Sharing Basis", 7200, "Breakfast"),
            ("Rameshwaram", "Daiwik Hotels Rameshwaram", "NH 49, Madurai Road, Rameshwaram", ["Pure Veg Dining", "Temple Shuttle", "Wi-Fi", "AC"], "Modern spiritual hospitality hotel.", "Superior Room", "2 Sharing Basis", 4800, "Breakfast"),
            ("Kanyakumari", "Sparsa Resort Kanyakumari", "Beach Road, Kanyakumari", ["Ocean View", "Swimming Pool", "Wi-Fi", "Restaurant"], "Seaside resort with sunrise views.", "Sea Facing Room", "2 Sharing Basis", 5200, "Breakfast"),
            ("Munnar", "Blanket Hotel & Spa", "Attukad Waterfalls Road, Munnar", ["Infinity Pool", "Waterfall View", "Spa", "Wi-Fi"], "5-star luxury resort facing Attukad Waterfalls.", "Blanket Valley Room", "2 Sharing Basis", 8900, "Breakfast"),
            ("Thekkady", "Spice Village - CGH Earth", "Kumily-Thekkady Road", ["Eco Cottages", "Pool", "Spice Garden", "Wi-Fi"], "Eco-luxury tribal-style cottages in spice estate.", "Spice Garden Cottage", "2 Sharing Basis", 9500, "Breakfast"),
            ("Wayanad", "Vythiri Village Resort", "Vythiri, Wayanad", ["Swimming Pool", "Zip Line", "Spa", "Wi-Fi"], "5-star rainforest resort in Wayanad.", "Deluxe Room", "2 Sharing Basis", 8400, "Breakfast"),
            ("Kochi", "Brunton Boatyard - CGH Earth", "Fort Kochi", ["Harbour View", "Pool", "Heritage Dining", "Wi-Fi"], "Waterfront heritage hotel overlooking Kochi harbour.", "Sea Facing Room", "2 Sharing Basis", 11500, "Breakfast"),
            ("Varkala", "Gateway Varkala - IHCL", "Janardhanapuram, Varkala", ["Cliffside Pool", "Spa", "Beach Access", "Wi-Fi"], "Resort perched near Varkala's iconic cliffs.", "Standard Sea View", "2 Sharing Basis", 7800, "Breakfast"),
            ("Kumarakom", "Kumarakom Lake Resort", "Kumarakom North, Kottayam", ["Infinity Pool", "Backwater Cruise", "Ayurveda"], "Heritage backwater luxury resort on Vembanad Lake.", "Heritage Villa", "2 Sharing Basis", 13500, "Breakfast"),
        ]

        for dest_name, hname, addr, facs, desc, rcat, rshare, rprice, rmeal in hotels_data:
            hotel, _ = Hotel.objects.get_or_create(
                destination=dest_map[dest_name],
                name=hname,
                defaults={"address": addr, "facilities": facs, "description": desc, "is_active": True},
            )
            if not HotelRoomType.objects.filter(hotel=hotel).exists():
                HotelRoomType.objects.create(
                    hotel=hotel, room_category=rcat, sharing_type=rshare, price=rprice, meal_plan=rmeal
                )

        # 4. VEHICLES
        vehicles_data = [
            ("Toyota Innova Crysta", "SUV", 7, 4500, "Per day (300 km limit) + driver allowance", "Spacious 7-seater AC SUV ideal for hill stations & family tours."),
            ("Maruti Ertiga", "MUV", 6, 3500, "Per day + toll & parking", "Comfortable 6-seater AC MUV for small families."),
            ("Tempo Traveller 17-Seater", "Tempo traveller", 17, 6500, "Per day pushback AC + driver allowance", "Ideal for corporate groups & large families."),
            ("Force Urbania 16-Seater", "Luxury Van", 16, 8500, "Premium AC luxury van per day", "Modern executive van with individual AC vents and reclining seats."),
            ("Mini Coach 21-Seater", "Mini Bus", 21, 9000, "Per day AC coach + driver & cleaner", "Best for school/college tours and group trips."),
            ("Luxury Coach 35-Seater", "Coach", 35, 13500, "Per day AC pushback bus", "Large group tour coach with luggage carrier."),
        ]

        for vname, vtype, cap, price, pdet, desc in vehicles_data:
            Vehicle.objects.get_or_create(
                name=vname,
                vehicle_type=vtype,
                defaults={
                    "seating_capacity": cap,
                    "base_price": price,
                    "pricing_details": pdet,
                    "description": desc,
                    "is_active": True,
                },
            )

        # 5. RESTAURANTS
        restaurants_data = [
            ("Ooty", "Earl's Secret (King's Cliff)", "Multi-Cuisine & Continental", "Scenic heritage dining room overlooking Ooty hills."),
            ("Ooty", "Adyar Ananda Bhavan (A2B)", "South Indian Vegetarian", "Popular family restaurant for South Indian tiffin and thali."),
            ("Kodaikanal", "Cloud Street", "Wood-Fired Pizza & Cafe", "Cozy hilltop cafe near Coaker's Walk."),
            ("Madurai", "Murugan Idli Shop", "Authentic Tamil Vegetarian", "Legendary soft idlis, pongal, and jigarthanda."),
            ("Madurai", "Kumar Mess", "Chettinad Non-Veg", "Famous Madurai Chettinad meals and kari dosa."),
            ("Munnar", "Rapsy Restaurant", "Kerala & North Indian", "Well-known family restaurant in Munnar town."),
            ("Munnar", "Saravana Bhavan Munnar", "South Indian Vegetarian", "Hygienic vegetarian meals and dosas."),
            ("Alleppey", "Thaff Delicacy", "Kerala Seafood & Malabar", "Traditional Alleppey karimeen pollichathu and biryani."),
            ("Thekkady", "Grandma's Cafe", "Kerala & Continental", "Relaxed garden cafe serving fresh spice-infused dishes."),
            ("Kochi", "Kashi Art Cafe", "Art Cafe & European", "Iconic Fort Kochi courtyard cafe."),
            ("Varkala", "Darjeeling Cafe", "Seafood & Cafe", "Cliffside ocean-view restaurant in Varkala."),
            ("Wayanad", "1980's A Nostalgic Restaurant", "Traditional Kerala Meals", "Authentic Wayanad sadya and Malabar cuisine."),
        ]

        for dest_name, rname, fcat, desc in restaurants_data:
            Restaurant.objects.get_or_create(
                destination=dest_map[dest_name],
                name=rname,
                defaults={"food_category": fcat, "description": desc, "is_active": True},
            )

        # 6. ACTIVITIES
        activities_data = [
            ("Ooty", "Nilgiri Mountain Toy Train Ride", 650, "Heritage steam/diesel toy train journey from Mettupalayam/Coonoor to Ooty."),
            ("Ooty", "Pykara Speed Boating", 900, "Thrilling motorboat ride across Pykara Lake."),
            ("Kodaikanal", "Kodaikanal Lake Pedal & Row Boating", 500, "1-hour scenic boating on the star-shaped Kodai Lake."),
            ("Alleppey", "Shikara Backwater Cruise (3 Hours)", 2400, "Private shaded shikara boat ride through narrow Alleppey canals."),
            ("Alleppey", "Backwater Kayaking Experience", 1200, "Guided morning sunrise kayaking through village waterways."),
            ("Thekkady", "Periyar Bamboo Rafting & Trek", 2800, "Full-day eco-tourism bamboo rafting inside Periyar Tiger Reserve."),
            ("Thekkady", "Kalaripayattu & Kathakali Show", 400, "Evening traditional Kerala martial art and classical dance performance."),
            ("Wayanad", "Wayanad Zipline & Giant Swing", 1100, "Adventure ziplining across lush tea and coffee valleys."),
            ("Kochi", "Kathakali Evening Show (Fort Kochi)", 450, "Traditional live makeup and Kathakali performance."),
            ("Varkala", "Surfing & Stand-Up Paddle Lesson", 1800, "Beginner-friendly morning surf session at Varkala Beach."),
        ]

        for dest_name, aname, price, desc in activities_data:
            Activity.objects.get_or_create(
                destination=dest_map[dest_name],
                name=aname,
                defaults={"price": price, "description": desc, "is_active": True},
            )

        # 7. PACKAGES
        packages_data = [
            ("Ooty", "Ooty - Coonoor Queen of Hills", "2 Nights / 3 Days", 18500, ["Hotel Stay", "Breakfast", "Sedan Cab", "Coonoor Sightseeing", "5% GST"], "Classic Nilgiri getaway covering Ooty Lake, Doddabetta, Botanical Garden & Coonoor."),
            ("Kodaikanal", "Kodaikanal Misty Lake Escape", "2 Nights / 3 Days", 17900, ["Hotel Stay", "Breakfast", "Sedan Cab", "All Sightseeing", "5% GST"], "Peaceful hill retreat covering Kodai Lake, Pillar Rocks, Coaker's Walk & Pine Forest."),
            ("Munnar", "Munnar - Thekkady - Alleppey Grand Kerala", "4 Nights / 5 Days", 38500, ["3N Hotel + 1N Houseboat", "Breakfast & Houseboat Meals", "Sedan Cab", "All Transfers", "5% GST"], "Complete Kerala hills, wildlife, and backwaters experience."),
            ("Munnar", "Munnar - Alleppey Honeymoon Special", "3 Nights / 4 Days", 49500, ["2N Munnar Hotel", "1N Private Houseboat", "Jeep Safari", "Sedan Cab", "5% GST"], "Romantic hill-and-backwater package with private houseboat stay."),
            ("Wayanad", "Wayanad Rainforest & Caves Retreat", "2 Nights / 3 Days", 19800, ["Resort Stay", "Breakfast", "Sedan Cab", "Edakkal Caves & Dam", "5% GST"], "North Kerala nature escape with waterfalls, dam, and caves."),
            ("Madurai", "Madurai - Rameshwaram - Kanyakumari Spiritual Trail", "3 Nights / 4 Days", 26500, ["3N Hotel Stay", "Breakfast", "Innova / Sedan Cab", "Temple & Coastal Transfers", "5% GST"], "Sacred Tamil Nadu circuit covering Meenakshi Temple, Pamban Bridge, Dhanushkodi & Triveni Sangam."),
            ("Varkala", "Kovalam - Varkala Coastal Kerala", "2 Nights / 3 Days", 21500, ["Beachfront Stay", "Breakfast", "Sedan Cab", "Airport Pickup/Drop", "5% GST"], "Sun-kissed Arabian Sea beaches and Varkala cliff cafes."),
            ("Kumarakom", "Kochi - Kumarakom Luxury Backwaters", "2 Nights / 3 Days", 29500, ["Luxury Resort Stay", "Breakfast", "Fort Kochi Tour", "Sedan Cab", "5% GST"], "Heritage Kochi streets combined with serene Vembanad Lake luxury."),
        ]

        for dest_name, pname, dur, price, svcs, desc in packages_data:
            Package.objects.get_or_create(
                destination=dest_map[dest_name],
                name=pname,
                defaults={
                    "duration": dur,
                    "package_price": price,
                    "included_services": svcs,
                    "description": desc,
                    "is_active": True,
                },
            )

        self.stdout.write(
            self.style.SUCCESS(
                f"Seeded TN & Kerala Master Data: "
                f"{Destination.objects.filter(is_deleted=False).count()} Destinations, "
                f"{TouristPlace.objects.filter(is_deleted=False).count()} Tourist Places, "
                f"{Hotel.objects.filter(is_deleted=False).count()} Hotels, "
                f"{Vehicle.objects.filter(is_deleted=False).count()} Vehicles, "
                f"{Restaurant.objects.filter(is_deleted=False).count()} Restaurants, "
                f"{Activity.objects.filter(is_deleted=False).count()} Activities, "
                f"{Package.objects.filter(is_deleted=False).count()} Packages."
            )
        )
