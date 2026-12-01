import os
from fastapi import APIRouter

router = APIRouter(prefix="/donors", tags=["donors"])


@router.get("/", summary="List of donors")
async def donors() -> dict[str, list[str]]:
    # The donor list is permanently hidden pending webhook implementation.
    # Legacy donor names (23 entries) have been removed from code per Legal's guidance.
    # They remain in git history if needed for reference.
    # 
    # A future PR will implement:
    # - Stripe webhook (checkout.session.completed, invoice.paid)
    # - Storage layer (KV or DB) for consented donor records
    # - This endpoint will then read from storage instead of returning empty.
    # 
    # PUBLIC_DONOR_LIST flag is kept for future use but currently has no effect.
    return {"donors": []}
