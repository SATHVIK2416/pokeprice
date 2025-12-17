import random

class PricingService:
    def get_price(self, card_name: str, variant: str = "Standard") -> float:
        # In a real app, this would query an external API (e.g., TCGPlayer, eBay)
        # or a local database
        
        mock_prices = {
            "Charizard Base Set": 350.00,
            "Pikachu Illustrator": 50000.00,
            "Blastoise 1st Edition": 420.00,
            "Mewtwo EX": 45.50,
            "Rayquaza Gold Star": 1200.00
        }
        
        base_price = mock_prices.get(card_name, random.uniform(10.0, 100.0))
        
        # Add some variance based on "condition" or market fluctuation
        final_price = base_price * random.uniform(0.9, 1.1)
        
        return round(final_price, 2)

price_service = PricingService()
